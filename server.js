const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs').promises;
const path = require('path');
const nodemailer = require('nodemailer');

// Load settings from .env (not in git). See .env.example for the names.
try {
    process.loadEnvFile(path.join(__dirname, '.env'));
} catch (error) {
    if (error.code !== 'ENOENT') throw error;
    console.warn('No .env file found: using environment variables only. See .env.example.');
}

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const POSTS_FILE = path.join(DATA_DIR, 'posts.json');

// Admin credentials come only from the environment. Without ADMIN_PASSWORD,
// admin login is disabled rather than falling back to a guessable default.
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
if (!ADMIN_PASSWORD) {
    console.warn('ADMIN_PASSWORD is not set: admin login is disabled.');
}

// Simple token storage (in production, use JWT or proper session management)
const activeTokens = new Set();

// Email configuration: set SMTP_USER and SMTP_PASS in .env (never in code)
const EMAIL_CONFIG = {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false, // true for 465, false for other ports
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
};

const RECIPIENT_EMAIL = process.env.RECIPIENT_EMAIL || 'contact@codelife.biz';

// Create reusable transporter object using SMTP transport
const transporter = nodemailer.createTransport({
    host: EMAIL_CONFIG.host,
    port: EMAIL_CONFIG.port,
    secure: EMAIL_CONFIG.secure,
    auth: EMAIL_CONFIG.auth
});

// Verify transporter configuration
transporter.verify(function (error, success) {
    if (error) {
        console.log('Email transporter error:', error);
        console.log('Note: Email functionality may not work. Set SMTP_USER and SMTP_PASS in .env.');
    } else {
        console.log('Email server is ready to send messages');
    }
});

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Ensure data directory exists
async function ensureDataDirectory() {
    try {
        await fs.mkdir(DATA_DIR, { recursive: true });
        // Initialize posts.json if it doesn't exist
        try {
            await fs.access(POSTS_FILE);
        } catch {
            await fs.writeFile(POSTS_FILE, JSON.stringify([], null, 2));
        }
        await seedPosts();
    } catch (error) {
        console.error('Error setting up data directory:', error);
    }
}

// Add the starter posts from content/blog-posts.json (kept in git) to the
// posts file (not in git). Posts are matched by id, so this never creates
// duplicates and never overwrites a post that was edited in the admin page.
// A starter post deleted in the admin page comes back on the next restart;
// remove it from content/blog-posts.json to delete it for good.
const SEED_POSTS_FILE = path.join(__dirname, 'content', 'blog-posts.json');

async function seedPosts() {
    let seed;
    try {
        seed = JSON.parse(await fs.readFile(SEED_POSTS_FILE, 'utf8'));
    } catch {
        return; // no starter posts
    }
    const posts = await readPosts();
    const existing = new Set(posts.map(p => p.id));
    const missing = seed.filter(p => !existing.has(p.id));
    if (missing.length) {
        await writePosts(posts.concat(missing));
        console.log(`Added ${missing.length} starter blog post(s)`);
    }
}

// Read posts from file
async function readPosts() {
    try {
        const data = await fs.readFile(POSTS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading posts:', error);
        return [];
    }
}

// Write posts to file
async function writePosts(posts) {
    try {
        await fs.writeFile(POSTS_FILE, JSON.stringify(posts, null, 2));
        return true;
    } catch (error) {
        console.error('Error writing posts:', error);
        return false;
    }
}

// Generate unique ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Generate auth token
function generateToken() {
    return Buffer.from(`${Date.now()}-${Math.random()}`).toString('base64');
}

// Authentication middleware
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access denied', message: 'No token provided' });
    }

    if (!activeTokens.has(token)) {
        return res.status(401).json({ error: 'Access denied', message: 'Invalid or expired token' });
    }

    next();
}

// API Routes

// Authentication Routes
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Missing credentials', message: 'Username and password are required' });
        }

        if (ADMIN_PASSWORD && username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
            const token = generateToken();
            activeTokens.add(token);
            
            // Set token expiration (24 hours)
            setTimeout(() => {
                activeTokens.delete(token);
            }, 24 * 60 * 60 * 1000);

            res.json({ 
                success: true, 
                token: token,
                message: 'Login successful' 
            });
        } else {
            res.status(401).json({ error: 'Invalid credentials', message: 'Invalid username or password' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Login failed', message: error.message });
    }
});

app.post('/api/auth/verify', authenticateToken, (req, res) => {
    res.json({ success: true, message: 'Token is valid' });
});

app.post('/api/auth/logout', authenticateToken, (req, res) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    activeTokens.delete(token);
    res.json({ success: true, message: 'Logged out successfully' });
});

// GET all posts
app.get('/api/posts', async (req, res) => {
    try {
        const posts = await readPosts();
        // Sort by date (newest first)
        posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        res.json(posts);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch posts', message: error.message });
    }
});

// GET single post by ID
app.get('/api/posts/:id', async (req, res) => {
    try {
        const posts = await readPosts();
        const post = posts.find(p => p.id === req.params.id);
        
        if (!post) {
            return res.status(404).json({ error: 'Post not found' });
        }
        
        res.json(post);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch post', message: error.message });
    }
});

// POST create new post (Protected)
app.post('/api/posts', authenticateToken, async (req, res) => {
    try {
        const { title, author, excerpt, content, category, imageUrl } = req.body;

        // Validation
        if (!title || !author || !excerpt || !content) {
            return res.status(400).json({ 
                error: 'Missing required fields', 
                message: 'Title, author, excerpt, and content are required' 
            });
        }

        const posts = await readPosts();
        
        const newPost = {
            id: generateId(),
            title,
            author,
            excerpt,
            content,
            category: category || null,
            imageUrl: imageUrl || null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        posts.push(newPost);
        const success = await writePosts(posts);

        if (!success) {
            return res.status(500).json({ error: 'Failed to save post' });
        }

        res.status(201).json(newPost);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create post', message: error.message });
    }
});

// PUT update post (Protected)
app.put('/api/posts/:id', authenticateToken, async (req, res) => {
    try {
        const { title, author, excerpt, content, category, imageUrl } = req.body;
        const posts = await readPosts();
        const postIndex = posts.findIndex(p => p.id === req.params.id);

        if (postIndex === -1) {
            return res.status(404).json({ error: 'Post not found' });
        }

        // Update post
        posts[postIndex] = {
            ...posts[postIndex],
            title: title || posts[postIndex].title,
            author: author || posts[postIndex].author,
            excerpt: excerpt || posts[postIndex].excerpt,
            content: content || posts[postIndex].content,
            category: category !== undefined ? category : posts[postIndex].category,
            imageUrl: imageUrl !== undefined ? imageUrl : posts[postIndex].imageUrl,
            updatedAt: new Date().toISOString()
        };

        const success = await writePosts(posts);

        if (!success) {
            return res.status(500).json({ error: 'Failed to update post' });
        }

        res.json(posts[postIndex]);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update post', message: error.message });
    }
});

// DELETE post (Protected)
app.delete('/api/posts/:id', authenticateToken, async (req, res) => {
    try {
        const posts = await readPosts();
        const postIndex = posts.findIndex(p => p.id === req.params.id);

        if (postIndex === -1) {
            return res.status(404).json({ error: 'Post not found' });
        }

        posts.splice(postIndex, 1);
        const success = await writePosts(posts);

        if (!success) {
            return res.status(500).json({ error: 'Failed to delete post' });
        }

        res.json({ message: 'Post deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete post', message: error.message });
    }
});

// Contact form endpoint
app.post('/api/contact', async (req, res) => {
    try {
        const { name, email, subject, message } = req.body;

        // Validation
        if (!name || !email || !subject || !message) {
            return res.status(400).json({ 
                error: 'Missing required fields', 
                message: 'All fields are required' 
            });
        }

        // Email validation
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ 
                error: 'Invalid email', 
                message: 'Please provide a valid email address' 
            });
        }

        // Log form submission
        console.log('Contact form submission received:');
        console.log('Name:', name);
        console.log('Email:', email);
        console.log('Subject:', subject);
        console.log('Message:', message);
        console.log('---');
        
        // Prepare email content
        const mailOptions = {
            from: `"${name}" <${EMAIL_CONFIG.auth.user}>`,
            to: RECIPIENT_EMAIL,
            replyTo: email,
            subject: `Contact Form: ${subject}`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #4B0082;">New Contact Form Submission</h2>
                    <div style="background: #f9fafb; padding: 20px; border-radius: 8px; margin: 20px 0;">
                        <p><strong>Name:</strong> ${name}</p>
                        <p><strong>Email:</strong> ${email}</p>
                        <p><strong>Subject:</strong> ${subject}</p>
                    </div>
                    <div style="background: #ffffff; padding: 20px; border-left: 4px solid #7F00FF; margin: 20px 0;">
                        <h3 style="color: #1f2937; margin-top: 0;">Message:</h3>
                        <p style="color: #4b5563; line-height: 1.6; white-space: pre-wrap;">${message}</p>
                    </div>
                    <p style="color: #6b7280; font-size: 12px; margin-top: 30px;">
                        This email was sent from the CodeLife Technologies contact form.
                    </p>
                </div>
            `,
            text: `
New Contact Form Submission

Name: ${name}
Email: ${email}
Subject: ${subject}

Message:
${message}
            `
        };

        // Send email
        try {
            const info = await transporter.sendMail(mailOptions);
            console.log('Email sent successfully:', info.messageId);
            
            res.json({ 
                success: true, 
                message: 'Thank you for your message. We will get back to you soon!' 
            });
        } catch (emailError) {
            console.error('Email sending error:', emailError);
            
            // Still return success to user, but log the error
            // In production, you might want to save to database as backup
            res.json({ 
                success: true, 
                message: 'Thank you for your message. We will get back to you soon!',
                note: 'Message received but email notification failed. Please contact us directly if urgent.'
            });
        }
    } catch (error) {
        console.error('Contact form error:', error);
        res.status(500).json({ 
            error: 'Failed to process contact form', 
            message: 'An error occurred. Please try again later or contact us directly.' 
        });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Blog API is running' });
});

// Debug: List all routes
app.get('/api/routes', (req, res) => {
    const routes = [
        'POST /api/auth/login',
        'POST /api/auth/verify',
        'POST /api/auth/logout',
        'GET /api/posts',
        'GET /api/posts/:id',
        'POST /api/posts (protected)',
        'PUT /api/posts/:id (protected)',
        'DELETE /api/posts/:id (protected)',
        'GET /api/health'
    ];
    res.json({ routes, message: 'Available API endpoints' });
});

// 404 handler for API routes
app.use('/api/*', (req, res) => {
    res.status(404).json({ 
        error: 'Not Found', 
        message: `API endpoint ${req.method} ${req.originalUrl} not found` 
    });
});

// Serve website static files (HTML, CSS, JS)
app.use(express.static(__dirname, {
    index: 'index.html',
    dotfiles: 'deny'
}));

// Global error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(err.status || 500).json({ 
        error: 'Internal Server Error', 
        message: err.message || 'An unexpected error occurred' 
    });
});

// Initialize and start server
async function startServer() {
    await ensureDataDirectory();
    
    app.listen(PORT, () => {
        console.log(`Website running on http://localhost:${PORT}`);
        console.log(`API endpoints available at http://localhost:${PORT}/api`);
        console.log(`Contact endpoint: POST http://localhost:${PORT}/api/contact`);
    });
}

startServer().catch(console.error);


