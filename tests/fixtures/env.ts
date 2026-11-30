import dotenv from 'dotenv';

dotenv.config();

export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';

export const JWT_SECRET = process.env.JWT_SECRET;

export const TEST_PREFIX = process.env.TEST_PREFIX ?? 'test_liza_';

export const DEFAULT_PASSWORD = process.env.DEFAULT_PASSWORD ?? 'Test@123';

export const DB_CONFIG = {
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  database: process.env.DB_NAME ?? 'dai_hire_me',
  user: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD,
};