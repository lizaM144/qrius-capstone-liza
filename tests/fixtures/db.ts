import { Pool } from "pg";
import { test as apiTest } from "./api";

export const test = apiTest.extend<{ db: Pool }>({
  db: async ({}, use) => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is missing from .env");
    }
    const db = new Pool({
      connectionString: databaseUrl,
    });
    await db.query("SELECT 1");
    await use(db);
    await db.end();
  },
});
export { expect } from "./api";
