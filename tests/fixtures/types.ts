// 3 different roles for users in the system
export type Role = 'admin' | 'employer' | 'jobseeker';

//info about a user returned by api
export interface User {
  id: number;
  full_name: string;
  email: string;
  role: Role;
  company?: string | null;
}

//successful login response from api
export interface AuthResponse {
  message: string;
  user: User;
  token: string;
}

//the data that is used to create a new user
export interface NewUser {
  full_name: string;
  email: string;
  password: string;
  role: 'employer' | 'jobseeker';
  phone?: string;
  company?: string;
}

//info about a job returned by api
export interface Job {
  id: number;
  title: string;
  company: string;
  location: string;
  job_type: string;
  category: string;
  description: string;
  requirements: string;
  salary_min: number | null;
  salary_max: number | null;
  status: string;
  employer_id: number;
}

//job creation data sent to api
export interface NewJob {
  title: string;
  company: string;
  location: string;
  job_type: string;
  category: string;
  description: string;
  requirements: string;
  salary_min?: number;
  salary_max?: number;
  status?: string;
}

//application info
export interface Application {
  id: number;
  job_id: number;
  applicant_id: number;
  status: string;
  cover_letter: string | null;
}

//health response
export interface HealthResponse {
  status: string;
  database: string;
}

// Statistics endpoint response.
export interface StatsResponse {
  open_jobs: number;
  companies: number;
  applications: number;
  jobseekers_count: number;
}