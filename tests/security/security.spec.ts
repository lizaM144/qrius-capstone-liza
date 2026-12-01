import { test, expect } from '../fixtures/db';
import { SEED_CREDENTIALS } from '../fixtures/api';
import { JWT_SECRET } from '../fixtures/env';
import * as jwt from 'jsonwebtoken';

test.describe('Security Tests', () => {
  test('TC_SEC_01 - Protected endpoints should be rejected requests without token', async ({ api }) => {

    const responses = [
      await api.get('/auth/me'),
      await api.get('/users'),
      await api.post('/jobs', {
        data: { title: 'Test Job' },
      }),
      await api.post('/applications', {
        data: { job_id: 1 },
      }),
    ];

    for (const response of responses) {
      expect(response.status()).toBe(401);
    }
  });


  test('TC_SEC_03 - Expired token should be rejected', async ({ api }) => {
    test.skip(!JWT_SECRET, 'JWT_SECRET is required to generate an expired token');
    const expiredToken = jwt.sign(
      {
        id: api.getSeedUserId('admin'),
        email: SEED_CREDENTIALS.admin.email,
        role: 'admin',
      },
      JWT_SECRET!,
      { expiresIn: '-1s' }
    );

    const meResponse = await api.get('/auth/me', {
      token: expiredToken,
    });

    const usersResponse = await api.get('/users', {
      token: expiredToken,
    });

    expect(meResponse.status()).toBe(403);
    expect(usersResponse.status()).toBe(403);
  });

  test('TC_SEC_04 - Only admin should access user management endpoints', async ({ api }) => {
    const userId = api.getSeedUserId('employer2');
    // Employer should be denied
    const employerGet = await api.get('/users', {
      role: 'employer',
    });

    const employerUpdate = await api.put(`/users/${userId}/status`, {
      role: 'employer',
      data: { is_active: true },
    });

    // Jobseeker should be denied
    const jobseekerGet = await api.get('/users', {
      role: 'jobseeker',
    });

    const jobseekerUpdate = await api.put(`/users/${userId}/status`, {
      role: 'jobseeker',
      data: { is_active: true },
    });

    expect(employerGet.status()).toBe(403);
    expect(employerUpdate.status()).toBe(403);
    expect(jobseekerGet.status()).toBe(403);
    expect(jobseekerUpdate.status()).toBe(403);

    // Admin should be allowed
    const adminGet = await api.get('/users', {
      role: 'admin',
    });

    const adminUpdate = await api.put(`/users/${userId}/status`, {
      role: 'admin',
      data: { is_active: true },
    });

    expect(adminGet.status()).toBe(200);
    expect(adminUpdate.status()).toBe(200);
  });

  test('TC_SEC_05 - Employer should not modify another employer job', async ({ api, db }) => {
    const job = await api.createJob({}, 'employer');
    try {
      //employee 2 tries to update employer 1's job
      const updateResponse = await api.put(`/jobs/${job.id}`, {
        role: 'employer2',
        data: { title: 'Unauthorized Job Update' },
      });

      // Employee 2 tries to delete employer 1's job
      const deleteResponse = await api.delete(`/jobs/${job.id}`, {
        role: 'employer2',
      });

      expect(updateResponse.status()).toBe(403);
      expect(deleteResponse.status()).toBe(403);

      //checking the original job
      const result = await db.query(
        'SELECT title FROM jobs WHERE id = $1',
        [job.id]
      );

      expect(result.rows[0].title).toBe(job.title);

    } finally {
      await db.query('DELETE FROM jobs WHERE id = $1', [job.id]);
    }
  });

  test('TC_SEC_06 - Employer should not update another employer application', async ({ api, db }) => {
    const job = await api.createJob({}, 'employer');
    let applicationId: number | undefined;

    try {
      //jobseeker applies to the job of employer1
      const application = await api.submitApplication(
        job.id,
        api.getSeedToken('jobseeker')
      );

      applicationId = application.id;

      //employer 2 tries to update the application of employer 1's job
      const response = await api.put(`/applications/${application.id}`, {
        role: 'employer2',
        data: { status: 'shortlisted' },
      });

      expect(response.status()).toBe(403);

      // Check 
      const result = await db.query(
        'SELECT status FROM applications WHERE id = $1',
        [application.id]
      );

      expect(result.rows[0].status).toBe('pending');

    } finally {
      if (applicationId) {
        await db.query('DELETE FROM applications WHERE id = $1', [applicationId]);
      }
      await db.query('DELETE FROM jobs WHERE id = $1', [job.id]);
    }
  });

  test('TC_SEC_07 - Employer should not update their job ownership', async ({ api, db }) => {
    let jobId: number | undefined;
    try {
      const employerAId = api.getSeedUserId('employer');
      const employerBId = api.getSeedUserId('employer2');

      const response = await api.post('/jobs', {
        role: 'employer',
        data: {
          title: 'Ownership Security Test',
          company: 'Test Company',
          location: 'Kathmandu',
          job_type: 'full-time',
          category: 'IT',
          description: 'Security testing job',
          requirements: 'Testing requirements',
          employer_id: employerBId,
        },
      });

      expect(response.status()).toBe(201);

      const result = await response.json();
      jobId = result.job.id;

      const jobRecord = await db.query(
        'SELECT employer_id FROM jobs WHERE id = $1',
        [jobId]
      );

      // The job should belong to employer A not employer B
      expect(Number(jobRecord.rows[0].employer_id)).toBe(employerAId);

    } finally {
      if (jobId) {
        await db.query('DELETE FROM jobs WHERE id = $1', [jobId]);
      }
    }
  });


  test('TC_SEC_08 - SQL injection payloads should not affect database', async ({ api, db }) => {
    const payloads = [
      "' OR '1'='1",
      "'; DROP TABLE users; --",
      "%27%20OR%201=1--",
    ];

    for (const payload of payloads) {
      const response = await api.get('/jobs', {
        params: { search: payload },
      });

      expect(response.status()).toBe(200);
      const result = await response.json();
      expect(Array.isArray(result.jobs)).toBe(true);
    }

    // Checking if it still exists
    const tables = await db.query(`
      SELECT
        to_regclass('public.users') AS users_table,
        to_regclass('public.jobs') AS jobs_table
    `);

    expect(tables.rows[0].users_table).not.toBeNull();
    expect(tables.rows[0].jobs_table).not.toBeNull();
  });

  test('TC_SEC_09 - XSS payload should not execute in browser', async ({ api, page, db }) => {
    const payload = '<img src=x onerror=alert("XSS")>';
    const job = await api.createJob({
      title: payload,
      description: payload,
    });

    let dialogDetected = false;
    try {
      page.on('dialog', async (dialog) => {
        dialogDetected = true;
        await dialog.dismiss();
      });

      await page.goto('http://localhost:3000');

      // Wait for the injected image 
      await page.locator('.job-card img').first().waitFor({
        state: 'attached',
        timeout: 5000,
      });

      await page.waitForTimeout(500);
      expect(dialogDetected).toBe(false);
    } finally {
      await db.query('DELETE FROM jobs WHERE id = $1', [job.id]);
    }
  });

  test('TC_SEC_10 - Weak passwords should be rejected', async ({ api, db }) => {
    const passwords = [
      '12345',
      'password',
      'abcdef',
      'Test@123',
      'ThisIsAVeryLongPassword123!',
    ];

    const actualStatuses: number[] = [];
    const createdUserIds: number[] = [];

    try {
      for (let i = 0; i < passwords.length; i++) {

        const response = await api.post('/auth/register', {
          data: {
            full_name: 'Password Test User',
            email: `security_password_${Date.now()}_${i}@example.com`,
            password: passwords[i],
            role: 'jobseeker',
          },
        });

        actualStatuses.push(response.status());

        // cleanign up any users that were created with strong passwords
        if (response.status() === 201) {
          const result = await response.json();
          createdUserIds.push(result.user.id);
        }
      }

      expect(actualStatuses).toEqual([400,400,400,201,201]);
    } finally {
      for (const userId of createdUserIds) {
        await db.query('DELETE FROM users WHERE id = $1', [userId]);
      }
    }
  });

  test('TC_SEC_11 - Deactivated account should not log in', async ({ api, db }) => {
    const user = await api.createUser('jobseeker');

    try {
      const deactivateResponse = await api.put(`/users/${user.id}/status`, {
        role: 'admin',
        data: { is_active: false },
      });

      expect(deactivateResponse.status()).toBe(200);

      //tryign to login
      const loginResponse = await api.post('/auth/login', {
        data: {
          email: user.email,
          password: user.password,
        },
      });

      expect(loginResponse.status()).toBe(403);

      const result = await loginResponse.json();
      expect(result.error).toBe('Account is deactivated');
      expect(result.token).toBeUndefined();

    } finally {
      //reactivate the account
      await api.put(`/users/${user.id}/status`, {
        role: 'admin',
        data: { is_active: true },
      });

      await db.query('DELETE FROM users WHERE id = $1', [user.id]);
    }
  });

});
