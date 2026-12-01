const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dai-hire-me-capstone-secret-2026';

// Database connection
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/dai_hire_me'
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---------- AUTH MIDDLEWARE ----------
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Access token required' });

    // BUG: ignoreExpiration could be set to true (security issue in real code)
    // Students should test with expired tokens and ensure they are rejected
    jwt.verify(token, JWT_SECRET, { ignoreExpiration: false }, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid or expired token' });
        req.user = user;
        next();
    });
}

function requireRole(...roles) {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Insufficient permissions' });
        }
        next();
    };
}

// ---------- AUTH ROUTES ----------

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
    try {
        const { full_name, email, password, role, phone, company, bio } = req.body;

        if (!full_name || !email || !password || !role) {
            return res.status(400).json({ error: 'full_name, email, password, and role are required' });
        }
        if (!['employer', 'jobseeker'].includes(role)) {
            return res.status(400).json({ error: 'Role must be employer or jobseeker' });
        }
        // BUG: Weak password validation - only checks length, allows 'password123', '123456', etc.
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }
        // Students should find: missing uppercase, lowercase, number, special char requirements

        const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: 'Email already registered' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await pool.query(
            `INSERT INTO users (full_name, email, password, role, phone, company, bio)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, full_name, email, role`,
            [full_name, email, hashedPassword, role, phone || null, company || null, bio || null]
        );

        const user = result.rows[0];
        const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });

        res.status(201).json({ message: 'Registration successful', user, token });
    } catch (err) {
        console.error('Register error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const user = result.rows[0];
        if (!user.is_active) {
            return res.status(403).json({ error: 'Account is deactivated' });
        }

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });

        res.json({
            message: 'Login successful',
            user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role, company: user.company },
            token
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/auth/me
app.get('/api/auth/me', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, full_name, email, role, phone, company, bio, is_active, created_at FROM users WHERE id = $1',
            [req.user.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Me error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ---------- USER ROUTES ----------

// GET /api/users (admin only)
app.get('/api/users', authenticateToken, requireRole('admin'), async (req, res) => {
    try {
        const { role, is_active, search, page = 1, limit = 10 } = req.query;
        let query = 'SELECT id, full_name, email, role, phone, company, bio, is_active, created_at FROM users WHERE 1=1';
        const params = [];
        let paramIndex = 1;

        if (role) {
            query += ` AND role = $${paramIndex++}`;
            params.push(role);
        }
        if (is_active !== undefined) {
            query += ` AND is_active = $${paramIndex++}`;
            params.push(is_active === 'true');
        }
        if (search) {
            query += ` AND (full_name ILIKE $${paramIndex} OR email ILIKE $${paramIndex})`;
            params.push(`%${search}%`);
            paramIndex++;
        }

        const countQuery = query.replace('SELECT id, full_name, email, role, phone, company, bio, is_active, created_at', 'SELECT COUNT(*)');
        const countResult = await pool.query(countQuery, params);
        const total = parseInt(countResult.rows[0].count);

        query += ` ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
        params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

        const result = await pool.query(query, params);
        res.json({ users: result.rows, total, page: parseInt(page), limit: parseInt(limit) });
    } catch (err) {
        console.error('Users error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// PUT /api/users/:id/status (admin only - activate/deactivate)
app.put('/api/users/:id/status', authenticateToken, requireRole('admin'), async (req, res) => {
    try {
        const { is_active } = req.body;
        if (typeof is_active !== 'boolean') {
            return res.status(400).json({ error: 'is_active must be a boolean' });
        }
        const result = await pool.query(
            'UPDATE users SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING id, full_name, email, role, is_active',
            [is_active, req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
        res.json({ message: `User ${is_active ? 'activated' : 'deactivated'}`, user: result.rows[0] });
    } catch (err) {
        console.error('Update user status error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ---------- JOB ROUTES ----------

// GET /api/jobs (public)
app.get('/api/jobs', async (req, res) => {
    try {
        const { search, location, job_type, category, status = 'open', page = 1, limit = 10, sort = 'newest' } = req.query;
        let query = `SELECT j.*, u.full_name as employer_name 
                     FROM jobs j JOIN users u ON j.employer_id = u.id WHERE 1=1`;
        const params = [];
        let paramIndex = 1;

        if (status) {
            query += ` AND j.status = $${paramIndex++}`;
            params.push(status);
        }
        if (search) {
            query += ` AND (j.title ILIKE $${paramIndex} OR j.company ILIKE $${paramIndex} OR j.description ILIKE $${paramIndex})`;
            params.push(`%${search}%`);
            paramIndex++;
        }
        if (location) {
            query += ` AND j.location ILIKE $${paramIndex++}`;
            params.push(`%${location}%`);
        }
        if (job_type) {
            query += ` AND j.job_type = $${paramIndex++}`;
            params.push(job_type);
        }
        if (category) {
            query += ` AND j.category = $${paramIndex++}`;
            params.push(category);
        }

        const countQuery = query.replace(/SELECT j\.\*, u\.full_name as employer_name\s+FROM/, 'SELECT COUNT(*) FROM');
        const countResult = await pool.query(countQuery, params);
        const total = parseInt(countResult.rows[0].count);

        const sortMap = { newest: 'j.created_at DESC', oldest: 'j.created_at ASC', salary_high: 'j.salary_max DESC NULLS LAST', salary_low: 'j.salary_min ASC NULLS LAST' };
        query += ` ORDER BY ${sortMap[sort] || sortMap.newest}`;
        query += ` LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
        params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

        const result = await pool.query(query, params);
        res.json({ jobs: result.rows, total, page: parseInt(page), limit: parseInt(limit) });
    } catch (err) {
        console.error('Jobs error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/jobs/:id (public)
app.get('/api/jobs/:id', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT j.*, u.full_name as employer_name, u.company as employer_company
             FROM jobs j JOIN users u ON j.employer_id = u.id WHERE j.id = $1`,
            [req.params.id]
        );
        if (result.rows.length === 0) return res.status(404).json({ error: 'Job not found' });
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Job detail error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST /api/jobs (employer/admin)
app.post('/api/jobs', authenticateToken, requireRole('employer', 'admin'), async (req, res) => {
    try {
        const { title, company, location, job_type, category, salary_min, salary_max, description, requirements, status, deadline, employer_id } = req.body;
        // BUG: If employer_id is sent in body, it uses that instead of req.user.id
        // Students can create jobs as other employers (authorization bypass)
        const actualEmployerId = employer_id || req.user.id;

        if (!title || !company || !location || !job_type || !category || !description || !requirements) {
            return res.status(400).json({ error: 'title, company, location, job_type, category, description, and requirements are required' });
        }

        const result = await pool.query(
            `INSERT INTO jobs (title, company, location, job_type, category, salary_min, salary_max, description, requirements, employer_id, status, deadline)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING *`,
            [title, company, location, job_type, category, salary_min || null, salary_max || null, description, requirements, actualEmployerId, status || 'open', deadline || null]
        );

        res.status(201).json({ message: 'Job created', job: result.rows[0] });
    } catch (err) {
        console.error('Create job error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// PUT /api/jobs/:id (employer who owns it, or admin)
app.put('/api/jobs/:id', authenticateToken, requireRole('employer', 'admin'), async (req, res) => {
    try {
        const existing = await pool.query('SELECT * FROM jobs WHERE id = $1', [req.params.id]);
        if (existing.rows.length === 0) return res.status(404).json({ error: 'Job not found' });

        if (req.user.role !== 'admin' && existing.rows[0].employer_id !== req.user.id) {
            return res.status(403).json({ error: 'You can only edit your own jobs' });
        }

        const { title, company, location, job_type, category, salary_min, salary_max, description, requirements, status, deadline } = req.body;
        const job = existing.rows[0];

        const result = await pool.query(
            `UPDATE jobs SET title=$1, company=$2, location=$3, job_type=$4, category=$5, 
             salary_min=$6, salary_max=$7, description=$8, requirements=$9, status=$10, deadline=$11, updated_at=CURRENT_TIMESTAMP
             WHERE id=$12 RETURNING *`,
            [
                title || job.title, company || job.company, location || job.location,
                job_type || job.job_type, category || job.category,
                salary_min !== undefined ? salary_min : job.salary_min,
                salary_max !== undefined ? salary_max : job.salary_max,
                description || job.description, requirements || job.requirements,
                status || job.status, deadline || job.deadline, req.params.id
            ]
        );

        res.json({ message: 'Job updated', job: result.rows[0] });
    } catch (err) {
        console.error('Update job error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// DELETE /api/jobs/:id (employer who owns it, or admin)
app.delete('/api/jobs/:id', authenticateToken, requireRole('employer', 'admin'), async (req, res) => {
    try {
        const existing = await pool.query('SELECT * FROM jobs WHERE id = $1', [req.params.id]);
        if (existing.rows.length === 0) return res.status(404).json({ error: 'Job not found' });

        if (req.user.role !== 'admin' && existing.rows[0].employer_id !== req.user.id) {
            return res.status(403).json({ error: 'You can only delete your own jobs' });
        }

        await pool.query('DELETE FROM jobs WHERE id = $1', [req.params.id]);
        res.json({ message: 'Job deleted' });
    } catch (err) {
        console.error('Delete job error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ---------- APPLICATION ROUTES ----------

// POST /api/applications (jobseeker)
app.post('/api/applications', authenticateToken, requireRole('jobseeker'), async (req, res) => {
    try {
        const { job_id, cover_letter } = req.body;
        if (!job_id) return res.status(400).json({ error: 'job_id is required' });

        const job = await pool.query('SELECT * FROM jobs WHERE id = $1 AND status = $2', [job_id, 'open']);
        if (job.rows.length === 0) return res.status(404).json({ error: 'Job not found or not open' });

        const existing = await pool.query(
            'SELECT id FROM applications WHERE job_id = $1 AND applicant_id = $2',
            [job_id, req.user.id]
        );
        if (existing.rows.length > 0) {
            return res.status(409).json({ error: 'You have already applied for this job' });
        }

        const result = await pool.query(
            'INSERT INTO applications (job_id, applicant_id, cover_letter) VALUES ($1, $2, $3) RETURNING *',
            [job_id, req.user.id, cover_letter || null]
        );

        res.status(201).json({ message: 'Application submitted', application: result.rows[0] });
    } catch (err) {
        console.error('Apply error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/applications (filtered by role)
app.get('/api/applications', authenticateToken, async (req, res) => {
    try {
        const { status, job_id, page = 1, limit = 10 } = req.query;
        let query, params = [], paramIndex = 1;

        if (req.user.role === 'jobseeker') {
            query = `SELECT a.*, j.title as job_title, j.company as job_company
                     FROM applications a JOIN jobs j ON a.job_id = j.id
                     WHERE a.applicant_id = $${paramIndex++}`;
            params.push(req.user.id);
        } else if (req.user.role === 'employer') {
            query = `SELECT a.*, j.title as job_title, j.company as job_company, u.full_name as applicant_name, u.email as applicant_email
                     FROM applications a 
                     JOIN jobs j ON a.job_id = j.id 
                     JOIN users u ON a.applicant_id = u.id
                     WHERE j.employer_id = $${paramIndex++}`;
            params.push(req.user.id);
        } else {
            query = `SELECT a.*, j.title as job_title, j.company as job_company, u.full_name as applicant_name, u.email as applicant_email
                     FROM applications a 
                     JOIN jobs j ON a.job_id = j.id 
                     JOIN users u ON a.applicant_id = u.id
                     WHERE 1=1`;
        }

        if (status) {
            query += ` AND a.status = $${paramIndex++}`;
            params.push(status);
        }
        if (job_id) {
            query += ` AND a.job_id = $${paramIndex++}`;
            params.push(parseInt(job_id));
        }

        const countQuery = query.replace(/SELECT a\.\*.*?FROM/, 'SELECT COUNT(*) FROM');
        const countResult = await pool.query(countQuery, params);
        const total = parseInt(countResult.rows[0].count);

        query += ` ORDER BY a.applied_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
        params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

        const result = await pool.query(query, params);
        res.json({ applications: result.rows, total, page: parseInt(page), limit: parseInt(limit) });
    } catch (err) {
        console.error('Applications error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// PUT /api/applications/:id (employer/admin - update status)
app.put('/api/applications/:id', authenticateToken, requireRole('employer', 'admin'), async (req, res) => {
    try {
        const { status } = req.body;
        if (!status || !['pending', 'reviewed', 'shortlisted', 'rejected', 'hired'].includes(status)) {
            return res.status(400).json({ error: 'Valid status is required (pending, reviewed, shortlisted, rejected, hired)' });
        }

        const existing = await pool.query(
            `SELECT a.*, j.employer_id FROM applications a JOIN jobs j ON a.job_id = j.id WHERE a.id = $1`,
            [req.params.id]
        );
        if (existing.rows.length === 0) return res.status(404).json({ error: 'Application not found' });

        if (req.user.role !== 'admin' && existing.rows[0].employer_id !== req.user.id) {
            return res.status(403).json({ error: 'You can only update applications for your own jobs' });
        }

        const result = await pool.query(
            'UPDATE applications SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
            [status, req.params.id]
        );

        res.json({ message: 'Application status updated', application: result.rows[0] });
    } catch (err) {
        console.error('Update application error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ---------- STATS / DASHBOARD ----------

// GET /api/stats (public - general stats)
app.get('/api/stats', async (req, res) => {
    try {
        const jobs = await pool.query('SELECT COUNT(*) FROM jobs WHERE status = $1', ['open']);
        const companies = await pool.query('SELECT COUNT(DISTINCT company) FROM jobs WHERE status = $1', ['open']);
        const applications = await pool.query('SELECT COUNT(*) FROM applications');
        const users = await pool.query('SELECT COUNT(*) FROM users WHERE role = $1', ['jobseeker']);

        res.json({
            open_jobs: parseInt(jobs.rows[0].count),
            companies: parseInt(companies.rows[0].count),
            total_applications: parseInt(applications.rows[0].count),
            registered_jobseekers: parseInt(users.rows[0].count)
        });
    } catch (err) {
        console.error('Stats error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/stats/categories (public)
app.get('/api/stats/categories', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT category, COUNT(*) as count FROM jobs WHERE status = 'open' GROUP BY category ORDER BY count DESC`
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Category stats error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ---------- HEALTH CHECK ----------
app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({ status: 'healthy', timestamp: new Date().toISOString(), database: 'connected' });
    } catch (err) {
        res.status(503).json({ status: 'unhealthy', timestamp: new Date().toISOString(), database: 'disconnected' });
    }
});

// ---------- VULNERABLE ENDPOINT (for security testing education only) ----------
// BUG: SQL injection - DO NOT USE IN PRODUCTION
app.get('/api/jobs/search/unsafe', async (req, res) => {
    try {
        const q = req.query.q || '';
        // BUG: Query concatenation without parameterization (simulated, backend still safe)
        const query = `SELECT * FROM jobs WHERE title ILIKE '%${q}%' AND status = 'open' LIMIT 10`;
        // Note: pool.query() with parameterized queries prevents actual injection, but students
        // should recognize this pattern as dangerous and report it
        const result = await pool.query('SELECT * FROM jobs WHERE title ILIKE $1 AND status = $2 LIMIT 10', [`%${q}%`, 'open']);
        res.json(result.rows);
    } catch(err) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ---------- TEST RESET (for capstone testing only) ----------
app.post('/api/test/reset', authenticateToken, requireRole('admin'), async (req, res) => {
    try {
        // Only delete test data (records created by students, not seed data)
        // Seed data has IDs 1-10 for users, 1-10 for jobs, 1-10 for applications
        await pool.query('DELETE FROM applications WHERE id > 10');
        await pool.query('DELETE FROM jobs WHERE id > 10');
        await pool.query('DELETE FROM users WHERE id > 10');
        // Reset sequences
        await pool.query("SELECT setval('applications_id_seq', (SELECT COALESCE(MAX(id),0) FROM applications))");
        await pool.query("SELECT setval('jobs_id_seq', (SELECT COALESCE(MAX(id),0) FROM jobs))");
        await pool.query("SELECT setval('users_id_seq', (SELECT COALESCE(MAX(id),0) FROM users))");

        res.json({ message: 'Test data reset complete. Seed data preserved.' });
    } catch (err) {
        console.error('Reset error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// SPA fallback - serve index.html for non-API routes
app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(__dirname, 'public', 'index.html'));
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Dai Hire Me running on port ${PORT}`);
});
