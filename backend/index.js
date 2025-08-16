require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-key'; // Use a strong secret in production!

app.use(cors());
app.use(express.json());

// --- AUTHENTICATION MIDDLEWARE ---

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
        console.error("Registration Error:", e); // Log the actual error
        if (e.code === 'P2002') {
            // Unique constraint violation
            res.status(400).json({ error: 'User with this email already exists.' });
        } else {
            // Other errors (e.g., database connection)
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

app.post('/api/messages', apiKeyAuth, async (req, res) => {
    const { text } = req.body;
    if (!text || text.trim() === '') return res.status(400).json({ error: 'Message text cannot be empty.' });

    const newMessage = await prisma.message.create({
        data: { text, siteId: req.site.id },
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
    // ... logic to verify user owns the site associated with this message ...
    const updatedMessage = await prisma.message.update({ where: { id: parseInt(id) }, data: { status } });
    res.json(updatedMessage);
});

app.delete('/api/admin/messages/:id', jwtAuth, async (req, res) => {
    const { id } = req.params;
    // ... logic to verify user owns the site associated with this message ...
    await prisma.message.delete({ where: { id: parseInt(id) } });
    res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
