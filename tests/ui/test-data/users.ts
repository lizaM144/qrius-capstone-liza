import { DEFAULT_PASSWORD } from '../../fixtures/env';
import type { Role, NewUser } from '../../fixtures/types';
type NonEmptyArray<T> = [T, ...T[]];

// Login information for a test account.
export interface TestAccount {
  email: string;
  password: string;
  role: Role;
}
//they all use the same default password
const password = DEFAULT_PASSWORD;

// Seeded users
export const SEEDED_USERS = {
  admin: {
    email: 'admin@daihireme.com',
    password,
    role: 'admin',
  },

  employers: [
    {
      email: 'sita@techcorp.com',
      password,
      role: 'employer',
    },
    {
      email: 'ramesh@leapfrog.com',
      password,
      role: 'employer',
    },
    {
      email: 'priya@daraz.com',
      password,
      role: 'employer',
    },
    {
      email: 'bikash@cotiviti.com',
      password,
      role: 'employer',
    },
  ],

  jobseekers: [
    {
      email: 'ram@gmail.com',
      password,
      role: 'jobseeker',
    },
    {
      email: 'gita@gmail.com',
      password,
      role: 'jobseeker',
    },
    {
      email: 'hari@gmail.com',
      password,
      role: 'jobseeker',
    },
    {
      email: 'sunita@gmail.com',
      password,
      role: 'jobseeker',
    },
    {
      email: 'prakash@gmail.com',
      password,
      role: 'jobseeker',
    },
  ],
} satisfies {
  admin: TestAccount;
  employers: NonEmptyArray<TestAccount>;
  jobseekers: NonEmptyArray<TestAccount>;
};

// Invalid login information.
export const INVALID_LOGIN_DATA = {
  wrongPassword: {
    email: SEEDED_USERS.jobseekers[0].email,
    password: 'WrongPassword123',
  },

  unknownEmail: {
    email: 'unknown_user_123@example.com',
    password,
  },
};

// Registration data for negative scenarios.
export const INVALID_REGISTRATION_DATA = {
  duplicateEmail: {
    full_name: 'Duplicate Test User',
    email: SEEDED_USERS.jobseekers[0].email,
    password,
    role: 'jobseeker',
  },

  weakPassword: {
    full_name: 'Weak Password User',
    email: 'weak_password_test@example.com',
    password: '123456',
    role: 'jobseeker',
  },
} satisfies {
  duplicateEmail: NewUser;
  weakPassword: NewUser;
};