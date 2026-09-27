import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DataSource } from 'typeorm';
import helmet from 'helmet';
import { AuditInterceptor } from './infrastructure/interceptors/audit.interceptor';
import { AllExceptionsFilter } from './infrastructure/filters/all-exceptions.filter';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  // rawBody: el webhook de pagos verifica la firma sobre los bytes exactos que
  // envió el proveedor (spec 009); el body ya parseado no sirve para eso.
  const app = await NestFactory.create(AppModule, { rawBody: true });

  // 0. Cabeceras de seguridad HTTP (HSTS, X-Frame-Options, X-Content-Type-Options, etc.)
  // CSP desactivada: esta API sirve JSON, no HTML, y la CSP por defecto de helmet
  // bloquea los scripts inline que usa la UI de Swagger en /docs (solo en no-producción).
  app.use(helmet({ contentSecurityPolicy: false }));

  // 1. CORS restringido a orígenes conocidos (lista separada por comas en ALLOWED_ORIGINS)
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: (origin, callback) => {
      // Sin header Origin (curl, apps móviles, health checks) -> permitir
      if (!origin) return callback(null, true);
      if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origen no permitido por CORS: ${origin}`), false);
    },
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    allowedHeaders: 'Content-Type, Accept, Authorization',
  });

  // 2. Pipes globales
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  // 2.b Filtro global de excepciones: respuesta de error consistente en todo el API
  app.useGlobalFilters(new AllExceptionsFilter());

  // 3. CONFIGURACIÓN DE AUDITORÍA (Declaración única de dataSource)
  const dataSource = app.get(DataSource);
  app.useGlobalInterceptors(new AuditInterceptor(dataSource));

  // 4. CONFIGURACIÓN SWAGGER (solo fuera de producción: no exponer el mapa del API públicamente)
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Buuh')
      .setDescription('Documentación oficial del API de Buuh Legacy E-commerce')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }

  // 5. Encendido del servidor
  const port = process.env.PORT || 3000;
  await app.listen(port);

  console.log(`Application is running on port: ${port}`);
}
bootstrap();
