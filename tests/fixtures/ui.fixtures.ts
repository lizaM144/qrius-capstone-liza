import { test as apiTest } from './api';
import type { Page } from '@playwright/test';
import { createLoggedInPage } from '../ui/helpers/auth';
import { SEEDED_USERS } from '../ui/test-data/users';
import { Pool } from 'pg';

interface UIFixtures {
  adminPage: Page;
  employerPage: Page;
  jobseekerPage: Page;
  db: Pool;
}

export const test = apiTest.extend<UIFixtures>({
  adminPage: async ({ browser, api }, use) => {
    const page = await createLoggedInPage(
      browser,
      api,
      SEEDED_USERS.admin
    );

    await use(page);
    await page.context().close();
  },

  employerPage: async ({ browser, api }, use) => {

    const page = await createLoggedInPage(
      browser,
      api,
      SEEDED_USERS.employers[0]
    );

    await use(page);

    await page.context().close();
  },


  jobseekerPage: async ({ browser, api }, use) => {

    const page = await createLoggedInPage(
      browser,
      api,
      SEEDED_USERS.jobseekers[0]
    );

    await use(page);

    await page.context().close();
  },

  db: async ({}, use) => {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing from .env');
  }

  const db = new Pool({
    connectionString: databaseUrl,
  });

  await db.query('SELECT 1');

  try {
    await use(db);
  } finally {
    await db.end();
  }
},

});

export { expect } from './api';