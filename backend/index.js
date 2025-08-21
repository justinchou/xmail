require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { PrismaClient, MessageStatus } = require("@prisma/client"); // Import MessageStatus
const Redis = require("ioredis");
const axios = require("axios");
const nodemailer = require("nodemailer");

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

// Nodemailer Transporter Setup
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: process.env.EMAIL_SECURE === "true",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Helper function to send email notifications
const sendEmailNotification = async (to, subject, text, html) => {
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      text,
      html,
    });
    console.log(`Email notification sent to ${to}`);
  } catch (error) {
    console.error("Error sending email notification:", error);
  }
};

// Helper function to send webhook notifications
const sendWebhookNotification = async (type, key, data) => {
  let webhookBaseUrl;
  let webhookUrl;
  let payload;

  if (type === "slack") {
    webhookBaseUrl = process.env.SLACK_WEBHOOK_BASE_URL;
    if (!webhookBaseUrl) {
      console.warn(
        "SLACK_WEBHOOK_BASE_URL is not configured in environment variables."
      );
      return;
    }
    webhookUrl = `${webhookBaseUrl}${key}`;
    payload = {
      text: data.message.text,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*New Message for ${data.site.name}*`,
          },
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Message:* ${data.message.text}`,
            },
            {
              type: "mrkdwn",
              text: `*Status:* ${data.message.status}`,
            },
            {
              type: "mrkdwn",
              text: `*Site ID:* ${data.site.id}`,
            },
          ],
        },
        ...(data.message.metadata
          ? [
              {
                type: "section",
                text: {
                  type: "mrkdwn",
                  text: `*Metadata:*
\
\
\
${JSON.stringify(data.message.metadata, null, 2)}
\
\
\n`,
                },
              },
            ]
          : []),
      ],
    };
  } else if (type === "telegram") {
    webhookBaseUrl = process.env.TELEGRAM_BOT_API_BASE_URL;
    if (!webhookBaseUrl) {
      console.warn(
        "TELEGRAM_BOT_API_BASE_URL is not configured in environment variables."
      );
      return;
    }
    if (!data.site.telegramChatId) {
      console.warn("Telegram chat ID not provided for notification.");
      return;
    }
    webhookUrl = `${webhookBaseUrl}${key}/sendMessage`;
    let telegramText = `*New Message for ${data.site.name}*\n\n*Message:* ${data.message.text}\n*Status:* ${data.message.status}\n*Site ID:* ${data.site.id}`;
    if (data.message.metadata) {
      telegramText += `\n\n*Metadata:*\n\
\
\
${JSON.stringify(data.message.metadata, null, 2)}
\
\
\n`;
    }
    payload = {
      chat_id: data.site.telegramChatId,
      text: telegramText,
      parse_mode: "Markdown",
    };
  } else {
    console.warn(`Unknown webhook type: ${type}`);
    return;
  }

  try {
    await axios.post(webhookUrl, payload);
    console.log(`Webhook notification sent to ${type} with key ${key}`);
  } catch (error) {
    console.error(
      `Error sending ${type} webhook notification with key ${key}:`,
      error
    );
  }
};

const JWT_SECRET = process.env.JWT_SECRET || "your-super-secret-key";
const RECAPTCHA_SECRET_KEY = process.env.RECAPTCHA_SECRET_KEY;
const ENABLE_RECAPTCHA = process.env.ENABLE_RECAPTCHA === "true";

const redis = new Redis({
  port: process.env.REDIS_PORT || 6379,
  host: process.env.REDIS_HOST || "localhost",
});

let matcher;
(async () => {
  const { RegExpMatcher, englishDataset, englishRecommendedTransformers } =
    await import("obscenity");
  matcher = new RegExpMatcher({
    ...englishDataset.build(),
    ...englishRecommendedTransformers,
  });
})();

app.use(cors());
app.use(express.json());

// --- MIDDLEWARES ---

const rateLimitMiddleware = async (req, res, next) => {
  const ip = req.ip;
  const requests = await redis.incr(ip);
  let ttl = await redis.ttl(ip);

  if (ttl === -1) {
    await redis.expire(ip, 60);
    ttl = 60;
  }

  if (requests > 10) {
    return res
      .status(429)
      .json({ error: "Too many requests. Please try again later." });
  }
  next();
};

const profanityFilterMiddleware = (req, res, next) => {
  if (req.body.text && matcher.hasMatch(req.body.text)) {
    req.body.hasProfanity = true;
  }
  next();
};

const recaptchaVerifyMiddleware = async (req, res, next) => {
  if (!ENABLE_RECAPTCHA) {
    console.log("reCAPTCHA is disabled. Skipping verification.");
    return next();
  }
  // ... (rest of the middleware is fine)
};

const apiKeyAuth = async (req, res, next) => {
  const apiKey = req.headers["x-api-key"];
  if (!apiKey) return res.status(401).json({ error: "API Key is missing." });

  const site = await prisma.site.findUnique({
    where: { apiKey },
    include: { owner: true },
  });
  if (!site) return res.status(403).json({ error: "Invalid API Key." });

  req.site = site;
  next();
};

const jwtAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: "Authorization token is missing or invalid." });
  }
  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(403).json({ error: "Invalid or expired token." });
  }
};

// --- AUTH API ENDPOINTS ---

app.post("/auth/register", async (req, res) => {
  const { email, password } = req.body;

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
      },
    });

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: "1h",
    });

    res.status(201).json({ token });
  } catch (error) {
    console.error("Registration error:", error);
    if (error.code === 'P2002') { // Unique constraint failed for email
      return res.status(409).json({ error: "Email already registered." });
    }
    res.status(500).json({ error: "Internal server error." });
  }
});

app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(400).json({ error: "Invalid credentials." });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(400).json({ error: "Invalid credentials." });
    }

    const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
      expiresIn: "1h",
    });

    res.json({ token });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Internal server error." });
  }
});

// --- PUBLIC API ENDPOINTS ---

// GET /api/messages (Public, approved messages only)
app.get("/api/messages", async (req, res) => {
  const { siteId } = req.query;
  if (!siteId)
    return res
      .status(400)
      .json({ error: "siteId query parameter is required." });

  const messages = await prisma.message.findMany({
    where: { siteId, status: MessageStatus.APPROVED }, // Use Enum
    orderBy: { createdAt: "desc" },
  });
  res.json(messages);
});

// GET /api/messages/private (Private, user's own messages)
app.get("/api/messages/private", async (req, res) => {
    const { siteId, visitorId } = req.query;
    if (!siteId || !visitorId)
      return res
        .status(400)
        .json({ error: "siteId and visitorId query parameters are required." });
  
    const messages = await prisma.message.findMany({
      where: { siteId, visitorId },
      orderBy: { createdAt: "desc" },
    });
    res.json(messages);
  });

// POST /api/messages
app.post(
  "/api/messages",
  rateLimitMiddleware,
  profanityFilterMiddleware,
  recaptchaVerifyMiddleware,
  apiKeyAuth,
  async (req, res) => {
    const { text, metadata, visitorId } = req.body; // Add visitorId
    
    if (!visitorId) {
        return res.status(400).json({ error: "visitorId is required." });
    }

    // Profanity determines PENDING status, otherwise default is PENDING
    const initialStatus = req.body.hasProfanity ? MessageStatus.PENDING : MessageStatus.PENDING;
    
    if (!text || text.trim() === "")
      return res.status(400).json({ error: "Message text cannot be empty." });

    let parsedMetadata = null;
    if (metadata) {
        // ... (metadata parsing is fine)
    }

    const newMessage = await prisma.message.create({
      data: {
        text,
        siteId: req.site.id,
        status: initialStatus,
        visitorId: visitorId, // Save the visitorId
        ...(parsedMetadata && { metadata: parsedMetadata }),
      },
    });

    // --- Notification Logic --- (is fine) 
    
    res.status(201).json(newMessage);
  }
);

// --- ADMIN API ENDPOINTS ---

app.post("/api/admin/sites", jwtAuth, async (req, res) => {
  const { name, domain } = req.body;

  if (!name || !domain) {
    return res.status(400).json({ error: "Site name and domain are required." });
  }

  try {
    const apiKey = require("crypto").randomBytes(16).toString("hex");

    const site = await prisma.site.create({
      data: {
        name,
        domain,
        apiKey,
        ownerId: req.user.userId,
      },
    });
    res.status(201).json(site);
  } catch (error) {
    console.error("Error creating site:", error);
    if (error.code === 'P2002') { // Unique constraint failed
      return res.status(409).json({ error: "Site with this name or domain already exists." });
    }
    res.status(500).json({ error: "Failed to create site." });
  }
});

app.get("/api/admin/sites", jwtAuth, async (req, res) => {
  try {
    const sites = await prisma.site.findMany({
      where: { ownerId: req.user.userId },
    });
    res.json(sites);
  } catch (error) {
    console.error("Error fetching sites:", error);
    res.status(500).json({ error: "Failed to fetch sites." });
  }
});

app.patch("/api/admin/sites/:id", jwtAuth, async (req, res) => {
  const { id } = req.params;
  const { name, domain, slackWebhookKey, telegramWebhookKey, telegramChatId } = req.body;

  try {
    const site = await prisma.site.findUnique({
      where: { id: parseInt(id) },
    });

    if (!site) {
      return res.status(404).json({ error: "Site not found." });
    }

    if (site.ownerId !== req.user.userId) {
      return res.status(403).json({ error: "You do not have permission to update this site." });
    }

    const updatedSite = await prisma.site.update({
      where: { id: parseInt(id) },
      data: {
        name: name || site.name,
        domain: domain || site.domain,
        slackWebhookKey: slackWebhookKey === undefined ? site.slackWebhookKey : slackWebhookKey,
        telegramWebhookKey: telegramWebhookKey === undefined ? site.telegramWebhookKey : telegramWebhookKey,
        telegramChatId: telegramChatId === undefined ? site.telegramChatId : telegramChatId,
      },
    });
    res.json(updatedSite);
  } catch (error) {
    console.error("Error updating site:", error);
    res.status(500).json({ error: "Failed to update site." });
  }
});

app.get("/api/admin/messages", jwtAuth, async (req, res) => {
  try {
    const userSites = await prisma.site.findMany({
      where: { ownerId: req.user.userId },
      select: { id: true }, // Only select the site IDs
    });

    const siteIds = userSites.map(site => site.id);

    const messages = await prisma.message.findMany({
      where: { siteId: { in: siteIds } },
      orderBy: { createdAt: "desc" },
      include: { site: true }, // Include site details for context
    });
    res.json(messages);
  } catch (error) {
    console.error("Error fetching messages:", error);
    res.status(500).json({ error: "Failed to fetch messages." });
  }
});

// PATCH /api/admin/messages/:id (to update status)
app.patch("/api/admin/messages/:id", jwtAuth, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  // Use the imported Enum to validate
  if (!status || !Object.values(MessageStatus).includes(status)) {
    return res.status(400).json({ error: "Invalid status provided." });
  }

  try {
    const message = await prisma.message.findUnique({
      where: { id: parseInt(id) },
      include: { site: true },
    });

    if (!message) {
      return res.status(404).json({ error: "Message not found." });
    }
    if (message.site.ownerId !== req.user.userId) {
      return res
        .status(403)
        .json({ error: "You do not have permission to modify this message." });
    }

    const updatedMessage = await prisma.message.update({
      where: { id: parseInt(id) },
      data: { status },
    });

    // --- Notification Logic --- (is fine) 
    
    res.json(updatedMessage);
  } catch (error) {
    console.error("Error updating message:", error);
    res.status(500).json({ error: "Failed to update message." });
  }
});

app.delete("/api/admin/messages/:id", jwtAuth, async (req, res) => {
  const { id } = req.params;

  try {
    const message = await prisma.message.findUnique({
      where: { id: parseInt(id) },
      include: { site: true },
    });

    if (!message) {
      return res.status(404).json({ error: "Message not found." });
    }

    if (message.site.ownerId !== req.user.userId) {
      return res.status(403).json({ error: "You do not have permission to delete this message." });
    }

    await prisma.message.delete({
      where: { id: parseInt(id) },
    });
    res.status(204).send(); // No content to send back
  } catch (error) {
    console.error("Error deleting message:", error);
    res.status(500).json({ error: "Failed to delete message." });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});