import { test, expect } from '../fixtures/api';
import { makeEmail, makeJob, makeUser } from '../fixtures/data';
import type {AuthResponse, HealthResponse,StatsResponse} from '../fixtures/types';
import { DEFAULT_PASSWORD } from '../fixtures/env';

test.describe('Dai Hire Me - API Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test('API-01: Health endpoint returns healthy status', async ({api}) => {
    const response = await api.get('/health');
    expect(response.status()).toBe(200);
    const body = (await response.json()) as HealthResponse;
    expect(body.status).toBe('healthy');
    expect(body.database).toBe('connected');
  });


  test('API-02: Register a valid jobseeker', async ({ api }) => {
    const payload = makeUser('jobseeker');

    const response = await api.post('/auth/register', {
      data: payload
    });

    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body.user.role).toBe('jobseeker');
    expect(body.user.id).toBeTruthy();
    expect(body.user.email).toBe(payload.email);
    expect(body.user.password).toBeUndefined();
    expect(body.token).toBeTruthy();
  });

//checking if application accepts weak password
const weakPasswords = [
  '123456',
  'abcdef',
  'password',
  'password123',
];

for (const weakPassword of weakPasswords) {
  test(` Reject weak password: ${weakPassword}`, async ({ api }) => {
    test.fail(true, 'BUG: Registration accepts weak passwords');
    const payload = makeUser('jobseeker', {
      password: weakPassword,
    });

    const response = await api.post('/auth/register', {
      data: payload,
    });
    expect(response.status()).toBe(400);
  });
}


   test('API_03 - Register a valid employer', async ({ api }) => {
   const payload = makeUser('employer', {
    company: 'test_liza_company',
  });

  //Register the employer
  const response = await api.post('/auth/register', {
    data: payload,
  });

  expect(response.status()).toBe(201);

  const body = await response.json();

  expect(body.user.role).toBe('employer');
  expect(body.user.email).toBe(payload.email);
  expect(body.token).toBeTruthy();

  //verify that the company was actually saved
  const profileResponse = await api.get('/auth/me', {
    token: body.token,
  });

  expect(profileResponse.status()).toBe(200);

  const profile = await profileResponse.json();

  expect(profile.company).toBe('test_liza_company');
  expect(profile.email).toBe(payload.email);
});

  test('API-04: Reject registration with missing fields', async ({ api}) => {
    const validUser = makeUser();

    const invalidPayloads = [
      { ...validUser, full_name: undefined },
      { ...validUser, email: undefined },
      { ...validUser, password: undefined },
      { ...validUser, role: undefined }
    ];

    for (const payload of invalidPayloads) {
      const response = await api.post('/auth/register', {
        data: payload
      });

      expect(response.status()).toBe(400);
    }
  });

  test('API-05: Reject registration with duplicate email', async ({api}) => {
    const payload = makeUser('jobseeker', {
      email: 'ram@gmail.com'
    });

    const response = await api.post('/auth/register', {
      data: payload
    });

    expect(response.status()).toBe(409);
  });

  test('API-06: Prevent self-registration as admin', async ({api}) => {
    const payload = {
      full_name: 'test_liza_admin',
      email: makeEmail(),
      password: DEFAULT_PASSWORD,
      role: 'admin'
    };

    const response = await api.post('/auth/register', {
      data: payload
    });

    expect(response.status()).toBe(400);
  });


test('Reject minimum salary greater than maximum salary', async ({ api }) => {
  test.fail(true, 'BUG: Invalid salary range is accepted');

  const response = await api.post('/jobs', {
    role: 'employer',
    data: {
      title: 'test_liza_Invalid_Salary_Range',
      company: 'Test Company',
      location: 'Kathmandu',
      job_type: 'full-time',
      category: 'Quality Assurance',
      description: 'Testing salary range',
      requirements: 'Basic QA knowledge',
      salary_min: 100000,
      salary_max: 30000,
    },
  });

  expect(response.status()).toBe(400);
});

  test('API-07: Login with valid credentials', async ({ api }) => {
    const response = await api.post('/auth/login', {
      data: {
        email: 'ram@gmail.com',
        password: DEFAULT_PASSWORD,
      },
    });

    expect(response.status()).toBe(200);

    const body = (await response.json()) as AuthResponse;

    expect(body.token).toBeTruthy();
    expect(body.user.email).toBe('ram@gmail.com');
    expect(body.user.role).toBe('jobseeker');
  });

  test('API-08: Reject incorrect password', async ({ api }) => {
    const response = await api.post('/auth/login', {
      data: {
        email: 'ram@gmail.com',
        password: 'WrongPassword123',
      },
    });

    expect(response.status()).toBe(401);
    const body = await response.json();
    expect(body.token).toBeUndefined();
  });

  test('API-09: Reject missing login credentials', async ({api }) => {
    const invalidPayloads = [
      {},
      { password: DEFAULT_PASSWORD },
      { email: 'ram@gmail.com' }
    ];

    for (const payload of invalidPayloads) {
      const response = await api.post('/auth/login', {
        data: payload
      });

      expect(response.status()).toBe(400);
    }
  });

  test('API-10: Authenticated user can access their profile', async ({api}) => {
    const response = await api.get('/auth/me', {
      role: 'jobseeker',
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.email).toBe('ram@gmail.com');
    expect(body.role).toBe('jobseeker');
    expect(body.id).toBe(api.getSeedUserId('jobseeker'));
  });

  test('API-11: Reject profile request without a token', async ({api}) => {
    const response = await api.get('/auth/me');
    expect(response.status()).toBe(401);
  });

  // 4. JOBS

  test('API-12: Anyone can view the jobs list', async ({ api }) => {
    const response = await api.get('/jobs');
    expect(response.status()).toBe(200);
    const body = await response.json();

    expect(Array.isArray(body.jobs)).toBeTruthy();
    expect(body.page).toBe(1);
    expect(body.limit).toBe(10);
    expect(typeof body.total).toBe('number');

    for (const job of body.jobs) {
      expect(job.status).toBe('open');
    }
  });

  test('API-13: Jobs support filtering', async ({api}) => {
    const searchResponse = await api.get('/jobs', {
      params: { search: 'QA' }
    });

    expect(searchResponse.status()).toBe(200);

    const searchBody = await searchResponse.json();

    for (const job of searchBody.jobs) {
      const searchableText =
        `${job.title} ${job.company} ${job.description}`.toLowerCase();

      expect(searchableText).toContain('qa');
    }

    const filters = {
      location: 'Kathmandu',
      job_type: 'full-time',
      category: 'Quality Assurance'
    };

    const filterResponse = await api.get('/jobs', {
      params: filters
    });

    expect(filterResponse.status()).toBe(200);

    const filterBody = await filterResponse.json();

    for (const job of filterBody.jobs) {
      expect(job.location.toLowerCase()).toContain('kathmandu');
      expect(job.job_type).toBe('full-time');
      expect(job.category).toBe('Quality Assurance');
    }
  });

  test('API-14 - Sort and paginate jobs', async ({ api }) => {
    const category = `test_liza_category_${Date.now()}`;

    // Create three jobs with different salary values.
    await api.createJob({
      ...makeJob({}),
      category,
      salary_min: 30000,
      salary_max: 40000
    });

    await api.createJob({
      ...makeJob({}),
      category,
      salary_min: 50000,
      salary_max: 60000
    });

    await api.createJob({
      ...makeJob({}),
      category,
      salary_min: 80000,
      salary_max: 90000
    });

    for (const sort of ['newest', 'oldest', 'salary_high', 'salary_low']) {
      const response = await api.get('/jobs', {
        params: { sort, category, limit: 10 }
      });

      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.jobs.length).toBe(3);
      if (sort === 'salary_high') {
        expect(body.jobs[0].salary_max).toBeGreaterThanOrEqual(
          body.jobs[1].salary_max
        );
      }

      if (sort === 'salary_low') {
        expect(body.jobs[0].salary_min).toBeLessThanOrEqual(
          body.jobs[1].salary_min
        );
      }
    }

    const page1 = await api.get('/jobs', {
      params: { category, page: 1, limit: 2 }
    });

    const page2 = await api.get('/jobs', {
      params: { category, page: 2, limit: 2 }
    });

    const firstBody = await page1.json();
    const secondBody = await page2.json();

    expect(firstBody.page).toBe(1);
    expect(firstBody.limit).toBe(2);
    expect(secondBody.page).toBe(2);

    const firstIds = firstBody.jobs.map((job: { id: number }) => job.id);
    const secondIds = secondBody.jobs.map((job: { id: number }) => job.id);

    expect(firstIds.length).toBe(2);
    expect(secondIds.length).toBe(1);

    for (const id of firstIds) {
      expect(secondIds).not.toContain(id);
    }
  });

  test('API-15: Employer can create a job', async ({ api }) => {
    const job = await api.createJob();
    expect(job.id).toBeTruthy();
    expect(job.employer_id).toBe(api.getSeedUserId('employer'));
    expect(job.title).toContain('test_liza');
  });

  test('API-16: Jobseeker cannot create a job', async ({ api }) => {
    const payload = makeJob();

    const anonymousResponse = await api.post('/jobs', {
      data: payload
    });

    expect(anonymousResponse.status()).toBe(401);

    const jobseekerResponse = await api.post('/jobs', {
      role: 'jobseeker',
      data: payload
    });

    expect(jobseekerResponse.status()).toBe(403);
  });

  test('API-16: Reject job creation with missing fields', async ({api}) => {
    const payload = makeJob();

    const anonymousResponse = await api.post('/jobs', {
      data: payload
    });

    expect(anonymousResponse.status()).toBe(401);

    const jobseekerResponse = await api.post('/jobs', {
      role: 'jobseeker',
      data: payload
    });

    expect(jobseekerResponse.status()).toBe(403);
  });

  test('API-17 - Validate required fields when creating job', async ({ api }) => {
    const validJob = makeJob();

    const requiredFields = [
      'title',
      'company',
      'location',
      'job_type',
      'category',
      'description',
      'requirements'
    ] as const;

    for (const field of requiredFields) {
      const payload = { ...validJob, [field]: undefined };

      const response = await api.post('/jobs', {
        role: 'employer',
        data: payload
      });

      expect(response.status(), `Missing field: ${field}`).toBe(400);
    }
  });


  test('API-18 - Update and delete job as admin', async ({ api }) => {
    const ownerJob = await api.createJob();

    const updateResponse = await api.put(`/jobs/${ownerJob.id}`, {
      role: 'employer',
      data: { title: 'test_liza_API_QA_Updated' }
    });

    expect(updateResponse.status()).toBe(200);

    const updatedResponse = await api.get(`/jobs/${ownerJob.id}`);
    const updatedBody = await updatedResponse.json();
    expect(updatedBody.title).toBe('test_liza_API_QA_Updated');

    const deleteResponse = await api.delete(`/jobs/${ownerJob.id}`, {
      role: 'employer'
    });

    expect(deleteResponse.status()).toBe(200);
    const deletedResponse = await api.get(`/jobs/${ownerJob.id}`);
    expect(deletedResponse.status()).toBe(404);

    // Also verify admin can delete a job
    const adminJob = await api.createJob();
    const adminDelete = await api.delete(`/jobs/${adminJob.id}`, {
      role: 'admin'
    });
    expect(adminDelete.status()).toBe(200);
  });

  test('API-19 - Reject update/delete by a different employer', async ({ api }) => {
    const job = await api.createJob();

    const updateResponse = await api.put(`/jobs/${job.id}`, {
      role: 'employer2',
      data: { title: 'test_liza_unauthorized_update' }
    });

    expect(updateResponse.status()).toBe(403);

    const deleteResponse = await api.delete(`/jobs/${job.id}`, {
      role: 'employer2'
    });

    expect(deleteResponse.status()).toBe(403);

    const verifyResponse = await api.get(`/jobs/${job.id}`);
    const body = await verifyResponse.json();

    expect(verifyResponse.status()).toBe(200);
    expect(body.title).toBe(job.title);
  });

  test('API-20: Apply to open job and Prevent duplicate applications', async ({ api }) => {
    const job = await api.createJob();

    //first application should succeed
    const firstResponse = await api.post('/applications', {
      role: 'jobseeker',
      data: {
        job_id: job.id,
        cover_letter: 'test_liza_application'
      }
    });

    expect(firstResponse.status()).toBe(201);

    const firstBody = await firstResponse.json();

    expect(firstBody.application.id).toBeTruthy();
    expect(firstBody.application.status).toBe('pending');

    //this should fail
    const duplicateResponse = await api.post('/applications', {
      role: 'jobseeker',
      data: {
        job_id: job.id,
        cover_letter: 'test_liza_application'
      }
    });

    expect(duplicateResponse.status()).toBe(409);
  });

  test('API-21 - Reject application to closed, draft or missing job', async ({ api }) => {
    const closedJob = await api.createJob({ status: 'closed' });
    const draftJob = await api.createJob({ status: 'draft' });

    for (const jobId of [closedJob.id, draftJob.id, 99999999]) {
      const response = await api.post('/applications', {
        role: 'jobseeker',
        data: { job_id: jobId }
      });

      expect(response.status()).toBe(404);
    }
  });


  test('API-22 - List applications with role-based scope and filters', async ({ api }) => {
    const job = await api.createJob();

    const applyResponse = await api.post('/applications', {
      role: 'jobseeker',
      data: {
        job_id: job.id,
        cover_letter: 'test_liza_scope_application'
      }
    });

    expect(applyResponse.status()).toBe(201);

    const applicationBody = await applyResponse.json();
    const applicationId = applicationBody.application.id;

    // Jobseeker sees their own application
    const seekerResponse = await api.get('/applications', {
      role: 'jobseeker'
    });

    expect(seekerResponse.status()).toBe(200);

    const seekerBody = await seekerResponse.json();

    expect(
      seekerBody.applications.some(
        (item: { id: number }) => item.id === applicationId
      )
    ).toBeTruthy();

    // Employer who owns the job sees the application
    const employerResponse = await api.get('/applications', {
      role: 'employer'
    });

    const employerBody = await employerResponse.json();

    expect(
      employerBody.applications.some(
        (item: { id: number }) => item.id === applicationId
      )
    ).toBeTruthy();

    // Another employer must not see it
    const otherEmployerResponse = await api.get('/applications', {
      role: 'employer2'
    });

    const otherEmployerBody = await otherEmployerResponse.json();

    expect(
      otherEmployerBody.applications.some(
        (item: { id: number }) => item.id === applicationId
      )
    ).toBeFalsy();

    // Admin sees all applications
    const adminResponse = await api.get('/applications', {
      role: 'admin'
    });

    const adminBody = await adminResponse.json();

    expect(
      adminBody.applications.some(
        (item: { id: number }) => item.id === applicationId
      )
    ).toBeTruthy();

    // Verify filters and pagination.
    const filteredResponse = await api.get('/applications', {
      role: 'admin',
      params: {
        status: 'pending',
        job_id: job.id,
        page: 1,
        limit: 5
      }
    });

    const filteredBody = await filteredResponse.json();

    expect(filteredResponse.status()).toBe(200);
    expect(filteredBody.page).toBe(1);
    expect(filteredBody.limit).toBe(5);

    for (const item of filteredBody.applications) {
      expect(item.status).toBe('pending');
      expect(item.job_id).toBe(job.id);
    }
  });

  test('API-23 - Update application status with valid and invalid values', async ({ api }) => {
    const job = await api.createJob();

    const applyResponse = await api.submitApplication(
      job.id,
      api.getSeedToken('jobseeker')
    );

    const validStatuses = [
      'pending',
      'reviewed',
      'shortlisted',
      'rejected',
      'hired'
    ];

    for (const status of validStatuses) {
      const response = await api.put(`/applications/${applyResponse.id}`, {
        role: 'employer',
        data: { status }
      });

      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.application.status).toBe(status);
    }

    const invalidResponse = await api.put(
      `/applications/${applyResponse.id}`,
      {
        role: 'employer',
        data: { status: 'unknown' }
      }
    );

    expect(invalidResponse.status()).toBe(400);
  });

  test('API-24 - Admin user listing and filters', async ({ api }) => {
    const response = await api.get('/users', {
      role: 'admin'
    });

    expect(response.status()).toBe(200);

    const body = await response.json();

    expect(Array.isArray(body.users)).toBeTruthy();

    const filteredResponse = await api.get('/users', {
      role: 'admin',
      params: {
        role: 'employer',
        is_active: true,
        search: 'sita',
        page: 1,
        limit: 5
      }
    });

    expect(filteredResponse.status()).toBe(200);

    const filteredBody = await filteredResponse.json();

    expect(filteredBody.page).toBe(1);
    expect(filteredBody.limit).toBe(5);

    for (const user of filteredBody.users) {
      expect(user.role).toBe('employer');
      expect(user.is_active).toBe(true);

      const searchableText =
        `${user.full_name} ${user.email}`.toLowerCase();

      expect(searchableText).toContain('sita');
    }

    const employerResponse = await api.get('/users', {
      role: 'employer'
    });

    expect(employerResponse.status()).toBe(403);

    const jobseekerResponse = await api.get('/users', {
      role: 'jobseeker'
    });

    expect(jobseekerResponse.status()).toBe(403);

    const anonymousResponse = await api.get('/users');

    expect(anonymousResponse.status()).toBe(401);
  });

  test('API-25 - Activate and deactivate a user as admin', async ({ api }) => {
    const newUser = makeUser('jobseeker');

    const registerResponse = await api.post('/auth/register', {
      data: newUser
    });

    expect(registerResponse.status()).toBe(201);

    const registerBody = await registerResponse.json();
    const userId = registerBody.user.id;

    const deactivateResponse = await api.put(`/users/${userId}/status`, {
      role: 'admin',
      data: { is_active: false }
    });

    expect(deactivateResponse.status()).toBe(200);

    const deactivateBody = await deactivateResponse.json();

    expect(deactivateBody.user.is_active).toBe(false);

    // A deactivated account must not be able to log in.
    const loginResponse = await api.post('/auth/login', {
      data: {
        email: newUser.email,
        password: newUser.password
      }
    });

    expect(loginResponse.status()).toBe(403);

    const activateResponse = await api.put(`/users/${userId}/status`, {
      role: 'admin',
      data: { is_active: true }
    });

    expect(activateResponse.status()).toBe(200);

    const activateBody = await activateResponse.json();

    expect(activateBody.user.is_active).toBe(true);

    const invalidResponse = await api.put(`/users/${userId}/status`, {
      role: 'admin',
      data: { is_active: 'true' }
    });

    expect(invalidResponse.status()).toBe(400);

    const missingResponse = await api.put(`/users/${userId}/status`, {
      role: 'admin',
      data: {}
    });

    expect(missingResponse.status()).toBe(400);

    const nonexistentResponse = await api.put('/users/99999999/status', {
      role: 'admin',
      data: { is_active: false }
    });

    expect(nonexistentResponse.status()).toBe(404);
  });

  test('API-24: Public statistics endpoints work', async ({
    api,
  }) => {
    const statsResponse = await api.get('/stats');

    expect(statsResponse.status()).toBe(200);

    const stats = (await statsResponse.json()) as StatsResponse;

    expect(typeof stats.open_jobs).toBe('number');
    expect(typeof stats.companies).toBe('number');

    const categoriesResponse = await api.get('/stats/categories');

    expect(categoriesResponse.status()).toBe(200);
  });
});
