import { config } from 'dotenv';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';

config({
  path: resolve(__dirname, '../../.env'),
});

const AppDataSource = new DataSource({
  type: 'postgres',
  uuidExtension: 'pgcrypto',

  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT ?? 5433),
  username: process.env.DATABASE_USERNAME,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,

  entities: [__dirname + '/../**/*.entity{.ts,.js}'],

  migrations: [__dirname + '/migrations/*{.ts,.js}'],

  synchronize: false,
});

export default AppDataSource;
