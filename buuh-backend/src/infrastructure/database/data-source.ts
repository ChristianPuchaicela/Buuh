import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ENTITIES } from './entities';

/**
 * DataSource para la CLI de TypeORM (generar/ejecutar/revertir migraciones).
 * Lee las mismas variables de entorno que AppModule. Uso (ver package.json):
 *
 *   npm run migration:generate --name=NombreDelCambio
 *   npm run migration:run
 *   npm run migration:revert
 *
 * En runtime las migraciones se ejecutan solas al arrancar (migrationsRun en
 * AppModule), así que la CLI es para desarrollo.
 */
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: ENTITIES,
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});
