import { test, expect } from "../fixtures/db";
import { makeEmail } from "../fixtures/data";
import { DEFAULT_PASSWORD } from "../fixtures/env";

test.describe("Database - User Tests", () => {
  test("TC_DB_01: Registration should persist user record", async ({
    api,
    db,
  }) => {
    const userData = {
      full_name: "Liza DB Test User",
      email: makeEmail(),
      password: DEFAULT_PASSWORD,
      role: "jobseeker" as const,
    };

    try {
      //register through api
      const response = await api.post("/auth/register", { data: userData });
      expect(response.status()).toBe(201);
      const responseData = await response.json();
      const result = await db.query("SELECT * FROM users WHERE email = $1", [
        userData.email,
      ]);
      expect(result.rows).toHaveLength(1);
      const savedUser = result.rows[0];

      //compare the values
      expect(savedUser.id).toBe(responseData.user.id);
      expect(savedUser.full_name).toBe(userData.full_name);
      expect(savedUser.email).toBe(userData.email);
      expect(savedUser.role).toBe(userData.role);

      //password must not be stored as plaintext
      expect(savedUser.password).not.toBe(userData.password);
      expect(savedUser.id).toBeGreaterThan(0);
    } finally {
      //cleanup
      await db.query("DELETE FROM users WHERE email = $1", [userData.email]);
    }
  });
});

test("TC_DB_02: Password should be hashed in the database", async ({
  api,
  db,
}) => {
  const email = "ram@gmail.com";
  const result = await db.query("SELECT password FROM users WHERE email = $1", [
    email,
  ]);
  expect(result.rows).toHaveLength(1);
  const storedPassword = result.rows[0].password;
  expect(storedPassword).not.toBe(DEFAULT_PASSWORD);

  // Check the expected bcrypt hash format
  expect(storedPassword).toMatch(/^\$2[aby]\$10\$/);

  //verifying if the original password still works or not
  const loginResponse = await api.post("/auth/login", {
    data: {
      email,
      password: DEFAULT_PASSWORD,
    },
  });
  expect(loginResponse.status()).toBe(200);
});

test("TC_DB_03: Database should reject duplicate email", async ({ db }) => {
  const email = "ram@gmail.com";

  //check to see if ram@gmail.com exists
  const originalUser = await db.query(
    "SELECT id, email FROM users WHERE email = $1",
    [email],
  );
  expect(originalUser.rows).toHaveLength(1);
  const originalId = originalUser.rows[0].id;

  const client = await db.connect();
  let duplicateRejected = false;

  try {
    await client.query("BEGIN");
    // inserting another user with the same email
    await client.query(
      `INSERT INTO users(full_name, email, password, role) VALUES ($1, $2, $3, $4)`,
      ["Duplicate User", email, "some-password-hash", "jobseeker"],
    );
  } catch (error) {
    const dbError = error as { code?: string };

    // PostgreSQL error 23505 means unique_violation
    duplicateRejected = dbError.code === "23505";
  } finally {
    // Undo the transaction
    await client.query("ROLLBACK");
    client.release();
  }

  expect(duplicateRejected).toBe(true);

  //checking if the original sitll exists
  const finalResult = await db.query(
    "SELECT id, email FROM users WHERE email = $1",
    [email],
  );

  expect(finalResult.rows).toHaveLength(1);
  expect(finalResult.rows[0].id).toBe(originalId);
});

test.describe("Database Tests - Jobs and Applications", () => {
  test("TC_DB_04 - Job created is saved correctly", async ({ api, db }) => {
    const jobData = {
      title: "QA Automation Engineer DB Test",
      company: "Dai Hire Me Test Company",
      location: "Kathmandu",
      job_type: "full-time",
      category: "IT",
      salary_min: 40000,
      salary_max: 70000,
      description: "Database persistence test job",
      requirements: "Basic Playwright knowledge",
    };

    //post that job
    const response = await api.post("/jobs", {
      role: "employer",
      data: jobData,
    });

    expect(response.status()).toBe(201);
    const result = await response.json();
    const jobId = result.job.id;

    //check in the database
    const databaseResult = await db.query("SELECT * FROM jobs WHERE id = $1", [
      jobId,
    ]);

    expect(databaseResult.rows).toHaveLength(1);
    const savedJob = databaseResult.rows[0];

    expect(savedJob.title).toBe(jobData.title);
    expect(savedJob.company).toBe(jobData.company);
    expect(savedJob.location).toBe(jobData.location);
    expect(savedJob.job_type).toBe(jobData.job_type);
    expect(savedJob.salary_min).toBe(jobData.salary_min);
    expect(savedJob.salary_max).toBe(jobData.salary_max);

    expect(savedJob.employer_id).toBe(api.getSeedUserId("employer"));
    expect(savedJob.currency).toBe("NPR");
    expect(savedJob.status).toBe("open");

    // Cleanup
    await api.delete(`/jobs/${jobId}`, { role: "employer" });
  });

  test("TC_DB_05 - Application are saved and duplicate application should be rejected", async ({
    api,
    db,
  }) => {
    const applicant = await api.createUser("jobseeker");
    const job = await api.createJob({
      title: "QA Engineer - Duplicate Application Test",
    });

    const application = await api.submitApplication(job.id, applicant.token);

    // Verify that it exists in the database
    const databaseResult = await db.query(
      `SELECT * FROM applications
       WHERE job_id = $1 AND applicant_id = $2`,
      [job.id, applicant.id],
    );

    expect(databaseResult.rows).toHaveLength(1);
    expect(databaseResult.rows[0].id).toBe(application.id);
    expect(databaseResult.rows[0].status).toBe("pending");

    //submitting the same application again
    const duplicateResponse = await api.post("/applications", {
      token: applicant.token,
      data: {
        job_id: job.id,
        cover_letter: "Trying to apply for the same job again.",
      },
    });

    expect(duplicateResponse.status()).toBe(409);

    //confirming only one application remain
    const finalResult = await db.query(
      `SELECT COUNT(*)::int AS count
       FROM applications
       WHERE job_id = $1 AND applicant_id = $2`,
      [job.id, applicant.id],
    );
    expect(finalResult.rows[0].count).toBe(1);

    await api.delete(`/jobs/${job.id}`, { role: "employer" });
    await db.query("DELETE FROM users WHERE id = $1", [applicant.id]);
  });

  test("TC_DB_06 - Application status update should be saved in database", async ({
    api,
    db,
  }) => {
    const applicant = await api.createUser("jobseeker");

    const job = await api.createJob({
      title: "QA Engineer - Status Update Test",
    });

    const application = await api.submitApplication(job.id, applicant.token);

    //updating the application status
    const updateResponse = await api.put(`/applications/${application.id}`, {
      role: "employer",
      data: { status: "shortlisted" },
    });

    expect(updateResponse.status()).toBe(200);

    // Check the updated status
    const afterUpdate = await db.query(
      "SELECT status, updated_at FROM applications WHERE id = $1",
      [application.id],
    );

    expect(afterUpdate.rows).toHaveLength(1);
    expect(afterUpdate.rows[0].status).toBe("shortlisted");

    // Cleanup.
    await api.delete(`/jobs/${job.id}`, { role: "employer" });
    await db.query("DELETE FROM users WHERE id = $1", [applicant.id]);
  });

  test("TC_DB_07 - Check that users only see applications they are allowed to see", async ({
    api,
    db,
  }) => {
    const applicantOne = await api.createUser("jobseeker");
    const applicantTwo = await api.createUser("jobseeker");

    //create one job under one employer
    const employerOneJob = await api.createJob(
      { title: "Employer One Test Job" },
      "employer",
    );

    const employerTwoJob = await api.createJob(
      { title: "Employer Two Test Job" },
      "employer2",
    );

    const applicationOne = await api.submitApplication(
      employerOneJob.id,
      applicantOne.token,
    );

    const applicationTwo = await api.submitApplication(
      employerTwoJob.id,
      applicantTwo.token,
    );

    // Jobseeker 1
    const applicantOneResponse = await api.get("/applications", {
      token: applicantOne.token,
    });

    expect(applicantOneResponse.status()).toBe(200);

    const applicantOneData = await applicantOneResponse.json();
    const applicantOneIds = applicantOneData.applications.map(
      (item: { id: number }) => item.id,
    );
    expect(applicantOneIds).toContain(applicationOne.id);

    // Jobseeker 2
    const applicantTwoResponse = await api.get("/applications", {
      token: applicantTwo.token,
    });

    expect(applicantTwoResponse.status()).toBe(200);

    const applicantTwoData = await applicantTwoResponse.json();
    const applicantTwoIds = applicantTwoData.applications.map(
      (item: { id: number }) => item.id,
    );
    expect(applicantTwoIds).toContain(applicationTwo.id);
    // Employer 1 should only see applications for their own job
    const employerOneResponse = await api.get("/applications", {
      role: "employer",
    });

    expect(employerOneResponse.status()).toBe(200);

    const employerOneData = await employerOneResponse.json();
    const employerOneIds = employerOneData.applications.map(
      (item: { id: number }) => item.id,
    );
    expect(employerOneIds).toContain(applicationOne.id);

    // Employer 2 should only see applications for their own job
    const employerTwoResponse = await api.get("/applications", {
      role: "employer2",
    });
    expect(employerTwoResponse.status()).toBe(200);
    const employerTwoData = await employerTwoResponse.json();
    const employerTwoIds = employerTwoData.applications.map(
      (item: { id: number }) => item.id,
    );
    expect(employerTwoIds).toContain(applicationTwo.id);
    // Admin should be able to see both applications
    const adminResponse = await api.get("/applications", {
      role: "admin",
    });
    expect(adminResponse.status()).toBe(200);
    const adminData = await adminResponse.json();
    const adminIds = adminData.applications.map(
      (item: { id: number }) => item.id,
    );
    expect(adminIds).toContain(applicationOne.id);
    expect(adminIds).toContain(applicationTwo.id);

    await api.delete(`/jobs/${employerOneJob.id}`, { role: "employer" });
    await api.delete(`/jobs/${employerTwoJob.id}`, { role: "employer2" });

    await db.query("DELETE FROM users WHERE id = $1", [applicantOne.id]);
    await db.query("DELETE FROM users WHERE id = $1", [applicantTwo.id]);
  });

  test("TC_DB_08 - Deleting a job should delete its applications", async ({
    api,
    db,
  }) => {
    const applicant = await api.createUser("jobseeker");
    const job = await api.createJob({
      title: "QA Engineer - Cascade Delete Test",
    });

    const application = await api.submitApplication(job.id, applicant.token);

    //application exist confirmation
    const beforeDelete = await db.query(
      "SELECT id FROM applications WHERE id = $1",
      [application.id],
    );
    expect(beforeDelete.rows).toHaveLength(1);

    // Delete
    const deleteResponse = await api.delete(`/jobs/${job.id}`, {
      role: "employer",
    });
    expect(deleteResponse.status()).toBe(200);

    // Check that the job and its application are both gone
    const deletedJob = await db.query("SELECT id FROM jobs WHERE id = $1", [
      job.id,
    ]);

    const deletedApplication = await db.query(
      "SELECT id FROM applications WHERE id = $1",
      [application.id],
    );

    expect(deletedJob.rows).toHaveLength(0);
    expect(deletedApplication.rows).toHaveLength(0);

    await db.query("DELETE FROM users WHERE id = $1", [applicant.id]);
  });

  test("TC_DB_09 - Database should reject invalid roles, job types, statuses and foreign keys", async ({
    db,
    api,
  }) => {
    const employerId = api.getSeedUserId("employer");

    //invalid role
    await expect(
      db.query(
        `INSERT INTO users (full_name, email, password, role)
       VALUES ($1, $2, $3, $4)`,
        [
          "Invalid Role User",
          `invalid-role-${Date.now()}@test.com`,
          "hashed-password",
          "superadmin",
        ],
      ),
    ).rejects.toMatchObject({ code: "23514" });

    //invalid job type
    await expect(
      db.query(
        `INSERT INTO jobs (
         title, company, location, job_type, category,salary_min, salary_max, description, requirements,employer_id, status, deadline)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          "Invalid Job Type Test",
          "F1 soft Company",
          "Kathmandu",
          "permanent",
          "Quality Assurance",
          50000,
          80000,
          "Job description",
          "Job requirements",
          employerId,
          "open",
          "2026-12-31",
        ],
      ),
    ).rejects.toMatchObject({ code: "23514" });

    //invalid job status
    await expect(
      db.query(
        `INSERT INTO jobs (title, company, location, job_type, category,salary_min, salary_max, description, requirements,
         employer_id, status, deadline
       )VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          "Invalid Job Status Test",
          "F1 soft Company",
          "Kathmandu",
          "full-time",
          "Quality Assurance",
          50000,
          80000,
          "Job description",
          "Job requirements",
          employerId,
          "pending",
          "2026-12-31",
        ],
      ),
    ).rejects.toMatchObject({ code: "23514" });

    //non existent employer id
    await expect(
      db.query(
        `INSERT INTO jobs (title, company, location, job_type, category,
         salary_min, salary_max, description, requirements,
         employer_id, status, deadline
       )VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          "Invalid Employer FK Test",
          "Test Company",
          "Kathmandu",
          "full-time",
          "Quality Assurance",
          50000,
          80000,
          "Test job description",
          "Test job requirements",
          999999999,
          "open",
          "2026-12-31",
        ],
      ),
    ).rejects.toMatchObject({ code: "23503" });
  });
});
