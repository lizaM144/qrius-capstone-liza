import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 10 },  
    { duration: '20s', target: 10 }, 
    { duration: '5s', target: 0 },  
  ],

  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const response = http.get(
    `${BASE_URL}/api/jobs?page=1&limit=10`
  );

  let jobsArrayExists = false;

  try {
    const responseBody = response.json();
    jobsArrayExists = Array.isArray(responseBody.jobs);
  } catch (error) {
    jobsArrayExists = false;
  }

  check(response, {
    'status code is 200': (r) => r.status === 200,
    'response time is below 500ms': (r) => r.timings.duration < 500,
    'response contains jobs array': () => jobsArrayExists,
  });

  sleep(1);
}