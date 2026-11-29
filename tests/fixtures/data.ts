import type { NewJob, NewUser } from './types';
import { TEST_PREFIX, DEFAULT_PASSWORD } from './env';

// Default password for newly created test accounts.
// export const DEFAULT_PASSWORD = 'Test@123';

//generating a unique email for each test
export function makeEmail(): string {
  return `${TEST_PREFIX}_${Date.now()}_${Math.floor(
    Math.random() * 10000
  )}@example.com`;
}

// Generate user registration data.
export function makeUser(
  role: 'jobseeker' | 'employer' = 'jobseeker',
  overrides: Partial<NewUser> = {}
): NewUser {
  return {
    full_name: 'Liza Test User',
    email: makeEmail(),
    password: DEFAULT_PASSWORD,
    role,
    ...overrides,
  };
}

// Generate job creation data.
export function makeJob(
  overrides: Partial<NewJob> = {}
): NewJob {
  return {
    title: `${TEST_PREFIX}QA Automation Engineer`,
    company: 'TechCorp',
    location: 'Kathmandu',
    job_type: 'full-time',
    category: 'Quality Assurance',
    description: 'A test job created using Playwright API automation.',
    requirements: 'Basic knowledge of software testing.',
    salary_min: 30000,
    salary_max: 60000,
    ...overrides,
  };
}