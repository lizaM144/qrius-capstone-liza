import { test as base, expect, type APIRequestContext, type APIResponse} from '@playwright/test';
import { makeJob, makeUser } from './data';
import type {AuthResponse, Job, NewJob, NewUser, Application, User} from './types';
import { DEFAULT_PASSWORD } from './env';

export { expect };

const API_PREFIX = '/api';
export type SeedRole = 'admin' | 'employer' | 'employer2' | 'jobseeker';

type Credentials = {
  email: string;
  password: string;
};
//credentials for seeded users
export const SEED_CREDENTIALS: Record<SeedRole, Credentials> = {
  admin: {
    email: 'admin@daihireme.com',
    password: DEFAULT_PASSWORD,
  },
  employer: {
    email: 'sita@techcorp.com',
    password: DEFAULT_PASSWORD,
  },
  employer2: {
    email: 'priya@daraz.com',
    password: DEFAULT_PASSWORD,
  },
  jobseeker: {
    email: 'ram@gmail.com',
    password: DEFAULT_PASSWORD,
  },
};


export interface SeedSession {
  id: number;
  token: string;
}
//api call options
export interface CallOptions {
  role?: SeedRole;
  token?: string;
  data?: unknown;
  params?: Record<string, string | number | boolean>;
}

export interface RegisteredUser extends NewUser {
  id: number;
  token: string;
}
//read the JSON response
export async function json<T>(response: APIResponse): Promise<T> {
  return (await response.json()) as T;
}
//communicate with backend
export class ApiClient {
  constructor(
    private readonly request: APIRequestContext,
    private readonly sessions: Record<SeedRole, SeedSession>
  ) {}

  private getHeaders(options: CallOptions): Record<string, string> {
    const token =
      options.token ??
      (options.role ? this.sessions[options.role].token : undefined);

    return token
      ? { Authorization: `Bearer ${token}` }
      : {};
  }

  async send(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    endpoint: string,
    options: CallOptions = {}
  ): Promise<APIResponse> {
    const requestOptions = {
      method,
      headers: this.getHeaders(options),
      ...(options.data !== undefined && { data: options.data }),
      ...(options.params !== undefined && { params: options.params }),
    };

    return this.request.fetch(`${API_PREFIX}${endpoint}`, requestOptions);
  }

  async get(endpoint: string, options: CallOptions = {}) {
    return this.send('GET', endpoint, options);
  }

  async post(endpoint: string, options: CallOptions = {}) {
    return this.send('POST', endpoint, options);
  }

  async put(endpoint: string, options: CallOptions = {}) {
    return this.send('PUT', endpoint, options);
  }

  async delete(endpoint: string, options: CallOptions = {}) {
    return this.send('DELETE', endpoint, options);
  }

  // Get the ID of a seeded user
  getSeedUserId(role: SeedRole): number {
    return this.sessions[role].id;
  }

  // Get the JWT token of a seeded user
  getSeedToken(role: SeedRole): string {
    return this.sessions[role].token;
  }

  //create new account through registration endpoint
  async createUser(
    role: 'jobseeker' | 'employer' = 'jobseeker',
    details: Partial<NewUser> = {}
  ): Promise<RegisteredUser> {
    const userData = makeUser(role, details);

    const response = await this.post('/auth/register', {data: userData});

    expect(response.status(), 'User registration').toBe(201);
    const result = await json<AuthResponse>(response);
    return {
      ...userData,
      id: result.user.id,
      token: result.token,
    };
  }

  //create a job using seeded employer or a registered user;s token
  async createJob(
    details: Partial<NewJob> = {},
    createdBy: SeedRole | { token: string } = 'employer'
  ): Promise<Job> {
    const authentication: CallOptions =
      typeof createdBy === 'string'
        ? { role: createdBy }
        : { token: createdBy.token };

    const response = await this.post('/jobs', {
      ...authentication,
      data: makeJob(details),
    });

    expect(response.status(), 'Job creation should succeed').toBe(201);

    const result = await json<{ job: Job }>(response);

    return result.job;
  }
//submit the application using jobseekr token
  async submitApplication(
    jobId: number,
    applicationToken: string,
    coverLetter = 'I am interested in this position.'
  ): Promise<Application> {
    const response = await this.post('/applications', {
      token: applicationToken,
      data: {
        job_id: jobId,
        cover_letter: coverLetter,
      },
    });

    expect(response.status(), 'Application should be submitted').toBe(201);
    const result = await json<{ application: Application }>(response);
    return result.application;
  }
}

export interface WorkerFixtures {
  seeds: Record<SeedRole, SeedSession>;
}

export interface TestFixtures {
  api: ApiClient;
}

async function loginSeedAccounts(
  request: APIRequestContext
): Promise<Record<SeedRole, SeedSession>> {
  const sessions = {} as Record<SeedRole, SeedSession>;

  for (const role of Object.keys(SEED_CREDENTIALS) as SeedRole[]) {
    const response = await request.post(`${API_PREFIX}/auth/login`, {
      data: SEED_CREDENTIALS[role],
    });

    expect(response.status(), `Could not log in as ${role}`).toBe(200);

    const account = await json<AuthResponse>(response);

    sessions[role] = {
      id: account.user.id,
      token: account.token,
    };
  }

  return sessions;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  seeds: [
    async ({ playwright }, use) => {
      const context = await playwright.request.newContext({
        baseURL:
          process.env.BASE_URL || 'http://localhost:3000',
      });

       try {
        const loggedInUsers = await loginSeedAccounts(context);

        await use(loggedInUsers);
      } finally {
        await context.dispose();
      }
    },
    { scope: 'worker' },
  ],

  api: async ({ request, seeds }, use) => {
    const client = new ApiClient(request, seeds);

    await use(client);
  },
});