import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DataSource } from 'typeorm';
import helmet from 'helmet';
import { AuditInterceptor } from './infrastructure/interceptors/audit.interceptor';
import { AllExceptionsFilter } from './infrastructure/filters/all-exceptions.filter';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { isOriginAllowed, parseAllowedOrigins, parseTrustProxy } from './infrastructure/config/http.config';

async function bootstrap() {
  // Se valida antes de crear la app: en producción sin ALLOWED_ORIGINS no arranca (spec 016).
  const allowedOrigins = parseAllowedOrigins(process.env.ALLOWED_ORIGINS, process.env.NODE_ENV);

  // rawBody: el webhook de pagos verifica la firma sobre los bytes exactos que
  // envió el proveedor (spec 009); el body ya parseado no sirve para eso.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });

  // IP real del cliente detrás del proxy de la plataforma (spec 016, H1): sin
  // esto todos los clientes comparten los límites por minuto.
  app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY, process.env.NODE_ENV));

  // 0. Cabeceras de seguridad HTTP (HSTS, X-Frame-Options, X-Content-Type-Options, etc.)
  // CSP desactivada: esta API sirve JSON, no HTML, y la CSP por defecto de helmet
  // bloquea los scripts inline que usa la UI de Swagger en /docs (solo en no-producción).
  app.use(helmet({ contentSecurityPolicy: false }));

  // 1. CORS restringido a orígenes conocidos (lista separada por comas en ALLOWED_ORIGINS).
  // Un origen no permitido recibe la respuesta sin cabeceras CORS (el navegador
  // la bloquea); antes el error se convertía en un 500 (spec 016, H5).
  app.enableCors({
    origin: (origin, callback) => callback(null, isOriginAllowed(origin, allowedOrigins)),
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
