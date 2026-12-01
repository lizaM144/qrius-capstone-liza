import http from 'k6/http';
import { check, sleep } from 'k6';

// Test configuration
export const options = {
  stages: [
    { duration: '5s', target: 5 },  
    { duration: '15s', target: 5 }, 
    { duration: '5s', target: 0 }, 
  ],

  thresholds: {
    http_req_duration: ['p(95)<1000'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const payload = JSON.stringify({
    email: 'ram@gmail.com',
    password: 'Test@123',
  });

  const response = http.post(
    `${BASE_URL}/api/auth/login`,
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );

  let tokenExists = false;

  try {
    const responseBody = response.json();
    tokenExists =
      typeof responseBody.token === 'string' &&
      responseBody.token.length > 0;
  } catch (error) {
    tokenExists = false;
  }

  check(response, {
    'login status code is 200': (r) => r.status === 200,
    'login response time is below 1 second': (r) =>
      r.timings.duration < 1000,
    'login response contains token': () => tokenExists,
  });

  sleep(2);
}