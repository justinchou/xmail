require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");
const Redis = require("ioredis");
const axios = require("axios"); // Import axios for HTTP requests
const nodemailer = require("nodemailer"); // Import nodemailer for email notifications

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

// Nodemailer Transporter Setup
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: process.env.EMAIL_SECURE === "true", // true for 465, false for other ports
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
    webhookUrl = `${webhookBaseUrl}${key}`; // Assuming key is the path after the base URL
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
                  text: `*Metadata:*\n\
\
\
${JSON.stringify(data.message.metadata, null, 2)}\
\
\
`,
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
      // Check if telegramChatId is available in data
      console.warn("Telegram chat ID not provided for notification.");
      return;
    }
    webhookUrl = `${webhookBaseUrl}${key}/sendMessage`; // Assuming key is the bot token
    let telegramText = `*New Message for ${data.site.name}*\n\n*Message:* ${data.message.text}\n*Status:* ${data.message.status}\n*Site ID:* ${data.site.id}`;
    if (data.message.metadata) {
      telegramText += `\n\n*Metadata:*\n\
\
\
${JSON.stringify(data.message.metadata, null, 2)}\
\
\
`;
    }
    payload = {
      chat_id: data.site.telegramChatId, // Get chat ID from data.site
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
const ENABLE_RECAPTCHA = process.env.ENABLE_RECAPTCHA === "true"; // New: reCAPTCHA toggle

// Initialize Redis client
const redis = new Redis({
  port: process.env.REDIS_PORT || 6379,
  host: process.env.REDIS_HOST || "localhost",
});

// Initialize profanity filter
let matcher; // Declare globally for obscenity
(async () => {
  // Async IIFE to handle dynamic import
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
    return res
      .status(429)
      .json({ error: "Too many requests. Please try again later." });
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
    console.log("reCAPTCHA is disabled. Skipping verification.");
    return next();
  }

  const { recaptchaToken } = req.body;

  if (!RECAPTCHA_SECRET_KEY) {
    console.warn(
      "RECAPTCHA_SECRET_KEY is not set. reCAPTCHA is enabled but cannot verify."
    );
    return res
      .status(500)
      .json({ error: "reCAPTCHA is enabled but not configured." });
  }

  if (!recaptchaToken) {
    return res.status(400).json({ error: "reCAPTCHA token is missing." });
  }

  try {
    const response = await axios.post(
      `https://www.google.com/recaptcha/api/siteverify?secret=${RECAPTCHA_SECRET_KEY}&response=${recaptchaToken}`
    );
    const { success, score } = response.data;

    if (success && score > 0.5) {
      // Adjust score threshold as needed
      next();
    } else {
      console.error("reCAPTCHA verification failed:", response.data);
      return res
        .status(400)
        .json({ error: "reCAPTCHA verification failed. Please try again." });
    }
  } catch (error) {
    console.error("Error verifying reCAPTCHA:", error);
    res
      .status(500)
      .json({ error: "Internal server error during reCAPTCHA verification." });
  }
};

// 1. For Public SDK (API Key)
const apiKeyAuth = async (req, res, next) => {
  const apiKey = req.headers["x-api-key"];
  if (!apiKey) return res.status(401).json({ error: "API Key is missing." });

  const site = await prisma.site.findUnique({
    where: { apiKey },
    include: { owner: true }, // Include owner to get email for notifications
  });
  if (!site) return res.status(403).json({ error: "Invalid API Key." });

  req.site = site;
  next();
};

// 2. For Admin Users (JWT)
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
  if (!email || !password)
    return res.status(400).json({ error: "Email and password are required." });

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, password: hashedPassword },
    });
    res.status(201).json({ id: user.id, email: user.email });
  } catch (e) {
    console.error("Registration Error:", e);
    if (e.code === "P2002") {
      res.status(400).json({ error: "User with this email already exists." });
    } else {
      res.status(500).json({ error: "Could not create user." });
    }
  }
});

app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: "Invalid credentials." });
  }

  const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, {
    expiresIn: "1d",
  });
  res.json({ token });
});

// --- PUBLIC API ENDPOINTS ---

app.get("/api/messages", async (req, res) => {
  const { siteId } = req.query;
  if (!siteId)
    return res
      .status(400)
      .json({ error: "siteId query parameter is required." });

  const messages = await prisma.message.findMany({
    where: { siteId, status: "approved" },
    orderBy: { createdAt: "desc" },
  });
  res.json(messages);
});

// Apply rate limiting, profanity filter, and reCAPTCHA verification to message posting
app.post(
  "/api/messages",
  rateLimitMiddleware,
  profanityFilterMiddleware,
  recaptchaVerifyMiddleware,
  apiKeyAuth,
  async (req, res) => {
    const { text, metadata } = req.body; // Add metadata to destructuring
    const initialStatus = req.body.hasProfanity ? "pending" : "approved";
    if (!text || text.trim() === "")
      return res.status(400).json({ error: "Message text cannot be empty." });

    // Validate metadata if provided
    let parsedMetadata = null;
    if (metadata) {
      try {
        parsedMetadata =
          typeof metadata === "string" ? JSON.parse(metadata) : metadata;
        // Ensure it's an object after parsing
        if (typeof parsedMetadata !== "object" || parsedMetadata === null) {
          return res
            .status(400)
            .json({
              error:
                "Metadata must be a valid JSON object or stringified JSON object.",
            });
        }
      } catch (e) {
        return res
          .status(400)
          .json({
            error:
              "Invalid metadata format. Must be a valid JSON string or object.",
          });
      }
    }

    const newMessage = await prisma.message.create({
      data: {
        text,
        siteId: req.site.id,
        status: initialStatus,
        ...(parsedMetadata && { metadata: parsedMetadata }), // Add metadata if present
      },
    });

    // --- Notification Logic for New Message ---
    if (
      req.site.enableEmailNotifications &&
      req.site.owner &&
      req.site.owner.email
    ) {
      const subject = `New Message for Your Site: ${req.site.name}`;
      let emailText = `You have a new message for your site "${req.site.name}":\n\n"${newMessage.text}"\n\nStatus: ${newMessage.status}`;
      let emailHtml = `<p>You have a new message for your site "<b>${req.site.name}</b>":</p><p>"<i>${newMessage.text}</i>"</p><p>Status: <b>${newMessage.status}</b></p>`;

      if (newMessage.metadata) {
        emailText += `\n\nMetadata: ${JSON.stringify(
          newMessage.metadata,
          null,
          2
        )}`;
        emailHtml += `<p><b>Metadata:</b><pre>${JSON.stringify(
          newMessage.metadata,
          null,
          2
        )}</pre></p>`;
      }
      sendEmailNotification(
        req.site.owner.email,
        subject,
        emailText,
        emailHtml
      );
    }

    if (req.site.slackWebhookKey) {
      sendWebhookNotification("slack", req.site.slackWebhookKey, {
        type: "newMessage",
        site: {
          id: req.site.id,
          name: req.site.name,
        },
        message: newMessage,
      });
    }

    if (req.site.telegramWebhookKey) {
      sendWebhookNotification("telegram", req.site.telegramWebhookKey, {
        type: "newMessage",
        site: req.site, // Pass the entire req.site object
        message: newMessage,
      });
    }
    // --- End Notification Logic ---
    res.status(201).json(newMessage);
  }
);

// --- ADMIN API ENDPOINTS ---

app.post("/api/admin/sites", jwtAuth, async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "Site name is required." });

  const newSite = await prisma.site.create({
    data: { name, ownerId: req.user.userId },
  });
  res.status(201).json(newSite);
});

app.get("/api/admin/sites", jwtAuth, async (req, res) => {
  try {
    const sites = await prisma.site.findMany({
      where: { ownerId: req.user.userId },
    });
    res.json(sites);
  } catch (error) {
    console.error("Error fetching user sites:", error);
    res.status(500).json({ error: "Failed to fetch user sites." });
  }
});

app.patch("/api/admin/sites/:id", jwtAuth, async (req, res) => {
  const { id } = req.params;
  const {
    name,
    enableEmailNotifications,
    slackWebhookKey,
    telegramWebhookKey,
    telegramChatId,
  } = req.body;

  try {
    const site = await prisma.site.findUnique({
      where: { id },
    });

    if (!site) {
      return res.status(404).json({ error: "Site not found." });
    }

    if (site.ownerId !== req.user.userId) {
      return res
        .status(403)
        .json({ error: "You do not have permission to modify this site." });
    }

    const updatedSite = await prisma.site.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(typeof enableEmailNotifications === "boolean" && {
          enableEmailNotifications,
        }),
        ...(slackWebhookKey !== undefined && { slackWebhookKey }),
        ...(telegramWebhookKey !== undefined && { telegramWebhookKey }),
        ...(telegramChatId !== undefined && { telegramChatId }),
      },
    });
    res.json(updatedSite);
  } catch (error) {
    console.error("Error updating site:", error);
    res.status(500).json({ error: "Failed to update site." });
  }
});

app.get("/api/admin/messages", jwtAuth, async (req, res) => {
  const { siteId } = req.query;
  if (!siteId) return res.status(400).json({ error: "siteId is required." });

  const site = await prisma.site.findFirst({
    where: { id: siteId, ownerId: req.user.userId },
  });
  if (!site)
    return res
      .status(404)
      .json({ error: "Site not found or you do not have access." });

  const messages = await prisma.message.findMany({ where: { siteId } });
  res.json(messages);
});

app.patch("/api/admin/messages/:id", jwtAuth, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const validStatuses = ["pending", "approved", "rejected"];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid status provided." });
  }

  try {
    const message = await prisma.message.findUnique({
      where: { id: parseInt(id) },
      include: { site: { include: { owner: true } } }, // Include owner to get email for notifications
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

    // --- Notification Logic for Message Status Update ---
    if (
      updatedMessage.site.enableEmailNotifications &&
      updatedMessage.site.owner &&
      updatedMessage.site.owner.email
    ) {
      const subject = `Message Status Updated for Your Site: ${updatedMessage.site.name}`;
      const emailText = `The status of a message for your site "${updatedMessage.site.name}" has been updated.\n\nMessage: "${updatedMessage.text}"\nNew Status: ${updatedMessage.status}`;
      const emailHtml = `<p>The status of a message for your site "<b>${updatedMessage.site.name}</b>" has been updated.</p><p>Message: "<i>${updatedMessage.text}</i>"</p><p>New Status: <b>${updatedMessage.status}</b></p>`;
      sendEmailNotification(
        updatedMessage.site.owner.email,
        subject,
        emailText,
        emailHtml
      );
    }

    if (updatedMessage.site.slackWebhookKey) {
      sendWebhookNotification("slack", updatedMessage.site.slackWebhookKey, {
        type: "messageStatusUpdate",
        site: {
          id: updatedMessage.site.id,
          name: updatedMessage.site.name,
        },
        message: updatedMessage,
      });
    }

    if (updatedMessage.site.telegramWebhookKey) {
      sendWebhookNotification(
        "telegram",
        updatedMessage.site.telegramWebhookKey,
        {
          type: "messageStatusUpdate",
          site: updatedMessage.site, // Pass the entire updatedMessage.site object
          message: updatedMessage,
        }
      );
    }
    // --- End Notification Logic ---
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
      return res
        .status(403)
        .json({ error: "You do not have permission to delete this message." });
    }

    await prisma.message.delete({ where: { id: parseInt(id) } });
    res.status(204).send();
  } catch (error) {
    console.error("Error deleting message:", error);
    res.status(500).json({ error: "Failed to delete message." });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
