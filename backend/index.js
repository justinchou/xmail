const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Middleware for API Key validation
const apiKeyAuth = async (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) {
    return res.status(401).json({ error: 'API Key is missing.' });
  }

  try {
    const site = await prisma.site.findUnique({
      where: { apiKey: apiKey },
    });

    if (!site) {
      return res.status(403).json({ error: 'Invalid API Key.' });
    }

    // Attach the site to the request object
    req.site = site;
    next();
  } catch (error) {
    console.error('API Key Auth Error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

// --- Public API Endpoints ---

// Get all approved messages for a specific site
app.get('/api/messages', async (req, res) => {
  const { siteId } = req.query;
  if (!siteId) {
    return res.status(400).json({ error: 'siteId query parameter is required.' });
  }

  try {
    const messages = await prisma.message.findMany({
      where: {
        siteId: siteId,
        status: 'approved',
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    res.json(messages);
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to retrieve messages.' });
  }
});

// Post a new message to a site
// This route is protected by our API key middleware
app.post('/api/messages', apiKeyAuth, async (req, res) => {
  const { text } = req.body;
  const { id: siteId } = req.site; // Get siteId from the middleware

  if (!text || text.trim() === '') {
    return res.status(400).json({ error: 'Message text cannot be empty.' });
  }

  try {
    const newMessage = await prisma.message.create({
      data: {
        text: text,
        siteId: siteId,
        // Status defaults to 'approved' as per schema, can be changed later
      },
    });
    res.status(201).json(newMessage);
  } catch (error) {
    console.error('Error posting message:', error);
    res.status(500).json({ error: 'Failed to post message.' });
  }
});


// --- Internal Admin Endpoint (for setup) ---

// An internal endpoint to create a site and get an API key
// In a real application, this would be part of a user registration flow.
app.post('/internal/setup/site', async (req, res) => {
    const { name } = req.body;
    if (!name) {
        return res.status(400).json({ error: 'Site name is required.' });
    }
    try {
        const newSite = await prisma.site.create({
            data: { name: name },
        });
        res.status(201).json({
            message: "Site created successfully! Save this API Key.",
            siteId: newSite.id,
            apiKey: newSite.apiKey,
        });
    } catch (error) {
        console.error('Error creating site:', error);
        res.status(500).json({ error: 'Failed to create site.' });
    }
});


app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});