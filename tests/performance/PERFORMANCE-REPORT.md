# Dai Hire Me - Performance Testing Report

## 1. Testing Overview

**Tool:** k6  
**Application:** Dai Hire Me  
**Backend URL:** http://localhost:3000  
**Testing type:** API Performance Testing

## 2. Performance Test Cases

| Test ID | Scenario | Type | Virtual Users | Duration |
|---|---|---|---:|---:|
| TC_PERF_01 | Job listing | Load | 10 | 30 seconds |
| TC_PERF_02 | User authentication | Load | 5 | 25 seconds |
| TC_PERF_03 | Job listing | Spike | 5 to 50 | 25 seconds |

## 3. Baseline Performance Expectations

| Metric | Jobs Listing | Authentication | Spike Test |
|---|---:|---:|---:|
| Response Time | p95 < 500ms | p95 < 1000ms | p99 < 2000ms |
| HTTP Failure Rate | < 1% | < 1% | < 5% |
| Successful Checks | > 99% | > 99% | > 95% |

## 4. Actual Test Results

### TC_PERF_01 - Job Listing Load Test

- Total Requests: 255
- Average Response Time: 8.59ms
- Median Response Time: 7.43ms
- p95 Response Time: 13.45ms
- Maximum Response Time: 76.75ms
- HTTP Failure Rate: 0%
- Successful Checks: 100%
- Result: **PASS**

### TC_PERF_02 - User Authentication Load Test

- Total Requests: 50
- Average Response Time: 149.04ms
- Median Response Time: 152.17ms
- p95 Response Time: 199.58ms
- Maximum Response Time: 231.24ms
- HTTP Failure Rate: 0%
- Successful Checks: 100%
- Result: **PASS**

### TC_PERF_03 - Job Listing Spike Test

- Total Requests: 793
- Average Response Time: 9.81ms
- Median Response Time: 7.50ms
- p99 Response Time: 30.22ms
- Maximum Response Time: 227.68ms
- HTTP Failure Rate: 0%
- Successful Checks: 100%
- Maximum Virtual Users: 50
- Result: **PASS**

## 5. Overall Summary

All three performance tests passed their predefined thresholds.

- The jobs listing endpoint handled 10 virtual users with a p95 response time of 13.45ms.
- The authentication endpoint handled 5 virtual users with a p95 response time of 199.58ms.
- The jobs listing endpoint handled a sudden increase to 50 virtual users with a p99 response time of 30.22ms.
- No failed HTTP requests were recorded.
- All test checks were successful.

## 6. Recommendations

- Continue monitoring API response times as application traffic increases.
- Optimize database queries if the response times increase.
- Perform additional stress testing to identify the application's maximum capacity.
- Repeat performance tests after major application or database changes.
