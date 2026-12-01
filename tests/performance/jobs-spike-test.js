import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 5 },  
    { duration: '5s', target: 50 }, 
    { duration: '10s', target: 50 },
    { duration: '5s', target: 0 }, 
  ],

  thresholds: {
    http_req_duration: ['p(99)<2000'],
    http_req_failed: ['rate<0.05'],
    checks: ['rate>0.95'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const response = http.get(`${BASE_URL}/api/jobs`);

  check(response, {
    'jobs endpoint returns 200': (r) => r.status === 200,
    'response time is below 2 seconds': (r) =>
      r.timings.duration < 2000,
  });

  sleep(1);
}