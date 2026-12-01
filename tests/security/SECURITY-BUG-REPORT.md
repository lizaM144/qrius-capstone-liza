# Dai Hire Me – Security Bug Report

**Project:** Dai Hire Me  
**Module:** Security Testing  
**Environment:** Local development environment  
**Reported by:** QA Tester  
**Date:** 1 December 2026

---

## BUG-SEC-001: Employer can create a job under another employer's account

**Related Test Case:** TC_SEC_07  
**Module:** Job Management / Authorization  
**Severity:** High  
**Priority:** High  

### Description
The application allows an authenticated employer to create a job posting using another employer's user ID by supplying an `employer_id` in the request body.

The backend uses the employer ID supplied by the client instead of always using the authenticated user's ID.

### Preconditions
- Employer A and Employer B accounts exist.
- Employer A is authenticated.
- Employer B's user ID is known.

### Steps to Reproduce
1. Log in as Employer A.
2. Send a POST request to `/api/jobs`.
3. Include valid job details in the request body.
4. Add Employer B's ID as `employer_id`.
5. Submit the request.
6. Check the newly created job's `employer_id` in the database.

### Sample Request
```json
{
  "title": "Security Test Job",
  "company": "Test Company",
  "location": "Kathmandu",
  "job_type": "full-time",
  "category": "IT",
  "description": "Testing job ownership",
  "requirements": "Basic requirements",
  "employer_id": 12
}
```

### Expected Result
The backend should ignore the client-supplied `employer_id` and assign the job to the authenticated employer.

Alternatively, it should reject an unauthorized ownership change.

### Actual Result
The backend accepts the supplied `employer_id` and creates the job under another employer's account.

---

## BUG-SEC-002: Stored Cross-Site Scripting (XSS) through job title

**Related Test Case:** TC_SEC_09  
**Module:** Job Listings / Frontend Security  
**Severity:** High  
**Priority:** High  

### Description
The application renders job information using `innerHTML` without properly escaping user-provided content.

An attacker can submit malicious HTML containing JavaScript event handlers as a job title. When another user views the public job listing, the injected code can execute in their browser.

### Preconditions
- An employer account is available.
- The public job listing page is accessible.

### Steps to Reproduce
1. Log in as an employer.
2. Create a job with the following title:

```html
<img src=x onerror=alert("XSS")>
```

3. Submit the job.
4. Open the public job listing page.
5. Observe whether the injected JavaScript executes.

### Expected Result
The application should display the supplied content as harmless text or safely sanitize it.

### Actual Result
The frontend inserts the job title into `innerHTML` without escaping it. The browser can interpret the injected HTML and execute the `onerror` event handler.

---

## BUG-SEC-003: Weak passwords are accepted during registration

**Related Test Case:** TC_SEC_10  
**Module:** Authentication / Registration  
**Severity:** Medium (provisional)  
**Priority:** Medium  

### Description
The registration endpoint checks only whether the password contains at least six characters.

It does not enforce additional password-strength requirements, such as uppercase letters, lowercase letters, numbers, or special characters.

### Preconditions
- Registration endpoint is accessible.
- A new, unused email address is available for each attempt.

### Steps to Reproduce
1. Send a POST request to `/api/auth/register`.
2. Use a weak password such as `password`.
3. Provide the other required registration details.
4. Submit the request.
5. Observe the registration response.

### Expected Result
If the agreed password policy requires stronger passwords, weak passwords should be rejected with an appropriate validation message.

### Actual Result
The backend accepts passwords such as:
- `password`
- `abcdef`
- `123456`

The only enforced rule is a minimum length of six characters.
---
