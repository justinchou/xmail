require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');
const axios = require('axios'); // Import axios for HTTP requests

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-key';
const RECAPTCHA_SECRET_KEY = process.env.RECAPTCHA_SECRET_KEY;
const ENABLE_RECAPTCHA = process.env.ENABLE_RECAPTCHA === 'true'; // New: reCAPTCHA toggle

// Initialize Redis client
const redis = new Redis({
    port: process.env.REDIS_PORT || 6379,
    host: process.env.REDIS_HOST || 'localhost',
});

// Initialize profanity filter
let matcher; // Declare globally for obscenity
(async () => { // Async IIFE to handle dynamic import
    const { RegExpMatcher, englishDataset, englishRecommendedTransformers } = await import('obscenity');
    matcher = new RegExpMatcher({
        ...englishDataset.build(),
        ...englishRecommendedTransformers,
    });
})();

app.use(cors());
app.use(express.json());

// --- MIDDLEWARES ---

// Rate Limiting Middleware
const rateLimitMiddleware = async (req, res, next) => {
    const ip = req.ip;
    const requests = await redis.incr(ip);
    let ttl = await redis.ttl(ip);

    if (ttl === -1) {
        await redis.expire(ip, 60);
        ttl = 60;
    }

    if (requests > 10) {
        return res.status(429).json({ error: 'Too many requests. Please try again later.' });
    }
    next();
};

// Profanity Filter Middleware
const profanityFilterMiddleware = (req, res, next) => {
    // Matcher instance is guaranteed to be initialized before app.listen
    if (req.body.text && matcher.hasMatch(req.body.text)) {
        req.body.hasProfanity = true;
    }
    next();
};

// reCAPTCHA Verification Middleware
const recaptchaVerifyMiddleware = async (req, res, next) => {
    // New: Check if reCAPTCHA is enabled
    if (!ENABLE_RECAPTCHA) {
        console.log('reCAPTCHA is disabled. Skipping verification.');
        return next();
    }

    const { recaptchaToken } = req.body;

    if (!RECAPTCHA_SECRET_KEY) {
        console.warn('RECAPTCHA_SECRET_KEY is not set. reCAPTCHA is enabled but cannot verify.');
        return res.status(500).json({ error: 'reCAPTCHA is enabled but not configured.' });
    }

    if (!recaptchaToken) {
        return res.status(400).json({ error: 'reCAPTCHA token is missing.' });
    }

    try {
        const response = await axios.post(
            `https://www.google.com/recaptcha/api/siteverify?secret=${RECAPTCHA_SECRET_KEY}&response=${recaptchaToken}`
        );
        const { success, score } = response.data;

        if (success && score > 0.5) { // Adjust score threshold as needed
            next();
        } else {
            console.error('reCAPTCHA verification failed:', response.data);
            return res.status(400).json({ error: 'reCAPTCHA verification failed. Please try again.' });
        }
    } catch (error) {
        console.error('Error verifying reCAPTCHA:', error);
        res.status(500).json({ error: 'Internal server error during reCAPTCHA verification.' });
    }
};


// 1. For Public SDK (API Key)
const apiKeyAuth = async (req, res, next) => {
    const apiKey = req.headers['x-api-key'];
    if (!apiKey) return res.status(401).json({ error: 'API Key is missing.' });

    const site = await prisma.site.findUnique({ where: { apiKey } });
    if (!site) return res.status(403).json({ error: 'Invalid API Key.' });

    req.site = site;
    next();
};

// 2. For Admin Users (JWT)
const jwtAuth = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authorization token is missing or invalid.' });
    }
    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(403).json({ error: 'Invalid or expired token.' });
    }
};

// --- AUTH API ENDPOINTS ---

app.post('/auth/register', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await prisma.user.create({
            data: { email, password: hashedPassword },
        });
        res.status(201).json({ id: user.id, email: user.email });
    } catch (e) {
        console.error("Registration Error:", e);
        if (e.code === 'P2002') {
            res.status(400).json({ error: 'User with this email already exists.' });
        } else {
            res.status(500).json({ error: 'Could not create user.' });
        }
    }
});

app.post('/auth/login', async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !await bcrypt.compare(password, user.password)) {
        return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: '1d' });
    res.json({ token });
});

// --- PUBLIC API ENDPOINTS ---

app.get('/api/messages', async (req, res) => {
    const { siteId } = req.query;
    if (!siteId) return res.status(400).json({ error: 'siteId query parameter is required.' });

    const messages = await prisma.message.findMany({
        where: { siteId, status: 'approved' },
        orderBy: { createdAt: 'desc' },
    });
    res.json(messages);
});

// Apply rate limiting, profanity filter, and reCAPTCHA verification to message posting
app.post('/api/messages', rateLimitMiddleware, profanityFilterMiddleware, recaptchaVerifyMiddleware, apiKeyAuth, async (req, res) => {
    const { text } = req.body;
    const initialStatus = req.body.hasProfanity ? 'pending' : 'approved';
    if (!text || text.trim() === '') return res.status(400).json({ error: 'Message text cannot be empty.' });

    const newMessage = await prisma.message.create({
        data: { text, siteId: req.site.id, status: initialStatus },
    });
    res.status(201).json(newMessage);
});

// --- ADMIN API ENDPOINTS ---

app.post('/api/admin/sites', jwtAuth, async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Site name is required.' });

    const newSite = await prisma.site.create({
        data: { name, ownerId: req.user.userId },
    });
    res.status(201).json(newSite);
});

app.get('/api/admin/sites', jwtAuth, async (req, res) => {
    try {
        const sites = await prisma.site.findMany({
            where: { ownerId: req.user.userId },
        });
        res.json(sites);
    } catch (error) {
        console.error('Error fetching user sites:', error);
        res.status(500).json({ error: 'Failed to fetch user sites.' });
    }
});

app.get('/api/admin/messages', jwtAuth, async (req, res) => {
    const { siteId } = req.query;
    if (!siteId) return res.status(400).json({ error: 'siteId is required.' });

    const site = await prisma.site.findFirst({ where: { id: siteId, ownerId: req.user.userId } });
    if (!site) return res.status(404).json({ error: 'Site not found or you do not have access.' });

    const messages = await prisma.message.findMany({ where: { siteId } });
    res.json(messages);
});

app.patch('/api/admin/messages/:id', jwtAuth, async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'approved', 'rejected'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status provided.' });
    }

    try {
        const message = await prisma.message.findUnique({
            where: { id: parseInt(id) },
            include: { site: true },
        });

        if (!message) {
            return res.status(404).json({ error: 'Message not found.' });
        }
        if (message.site.ownerId !== req.user.userId) {
            return res.status(403).json({ error: 'You do not have permission to modify this message.' });
        }

        const updatedMessage = await prisma.message.update({
            where: { id: parseInt(id) },
            data: { status },
        });
        res.json(updatedMessage);
    } catch (error) {
        console.error('Error updating message:', error);
        res.status(500).json({ error: 'Failed to update message.' });
    }
});

app.delete('/api/admin/messages/:id', jwtAuth, async (req, res) => {
    const { id } = req.params;

    try {
        const message = await prisma.message.findUnique({
            where: { id: parseInt(id) },
            include: { site: true },
        });

        if (!message) {
            return res.status(404).json({ error: 'Message not found.' });
        }
        if (message.site.ownerId !== req.user.userId) {
            return res.status(403).json({ error: 'You do not have permission to delete this message.' });
        }

        await prisma.message.delete({ where: { id: parseInt(id) } });
        res.status(204).send();
    } catch (error) {
        console.error('Error deleting message:', error);
        res.status(500).json({ error: 'Failed to delete message.' });
    }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});