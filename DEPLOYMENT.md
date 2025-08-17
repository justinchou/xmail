## XMail Platform Deployment Guide

This guide provides instructions for self-hosting the XMail platform using Docker and Docker Compose.

## Prerequisites

Before you begin, ensure you have the following installed on your system:

*   **Docker:** [Install Docker](https://docs.docker.com/get-docker/)
*   **Docker Compose:** [Install Docker Compose](https://docs.docker.com/compose/install/) (usually comes with Docker Desktop)
*   **Git:** [Install Git](https://git-scm.com/book/en/v2/Getting-Started-Installing-Git)

## 1. Clone the Repository

First, clone the XMail platform repository to your local machine:

```bash
git clone https://github.com/your-repo/xmail.git # Replace with your actual repository URL
cd xmail
```

## 2. Configure Environment Variables

The backend service requires several environment variables for database connection, Redis, JWT secrets, and notification settings.

Create a `.env` file in the `xmail/backend/` directory (if it doesn't already exist) and populate it with your specific configurations.

**Example `backend/.env`:**

```
# Database
DATABASE_URL="postgresql://user:password@db:5432/xmaildb?schema=public"
POSTGRES_USER=user
POSTGRES_PASSWORD=password
POSTGRES_DB=xmaildb

# Redis
REDIS_HOST=redis
REDIS_PORT=6379

# JWT Secret (IMPORTANT: Change this to a strong, unique secret)
JWT_SECRET=your-strong-jwt-secret

# Google reCAPTCHA (Optional)
RECAPTCHA_SECRET_KEY=your-recaptcha-secret-key
ENABLE_RECAPTCHA=false # Set to true to enable reCAPTCHA

# Email Notifications (Optional)
EMAIL_HOST=smtp.your-email-provider.com
EMAIL_PORT=587
EMAIL_SECURE=false # true for 465, false for other ports
EMAIL_USER=your-email-username
EMAIL_PASS=your-email-password
EMAIL_FROM=no-reply@yourdomain.com

# Slack Webhook Base URL (Optional)
# This is the base URL for Slack webhooks, e.g., https://hooks.slack.com/services/
# The dynamic part (e.g., T12345678/B12345678/abcdefg) will be configured per site in the admin panel.
SLACK_WEBHOOK_BASE_URL=https://hooks.slack.com/services/

# Telegram Bot API Base URL (Optional)
# This is the base URL for Telegram Bot API, e.g., https://api.telegram.org/bot
# The dynamic part (your bot token) will be configured per site in the admin panel.
TELEGRAM_BOT_API_BASE_URL=https://api.telegram.org/bot
```

**Note:** All backend environment variables should now be configured in the `backend/.env` file. The `docker-compose.yml` will load these variables directly.

## 3. Build and Run with Docker Compose

Navigate to the root directory of the cloned repository (where `docker-compose.yml` is located) and run the following command to build the Docker images and start the services:

```bash
docker-compose up --build -d
```

*   `--build`: Builds the images before starting containers. Use this when you make changes to the `Dockerfile` or application code.
*   `-d`: Runs the containers in detached mode (in the background).

## 4. Apply Database Migrations

After the `db` service is up and running, you need to apply the Prisma database migrations.

First, ensure the backend service is running. Then, execute the migrations from your host machine (assuming you have `yarn` and `prisma` installed globally or within the project's `node_modules`):

```bash
# Navigate to the project root if you're not already there
cd /path/to/xmail

# Run Prisma migrations
yarn workspace backend prisma migrate deploy
```

This command will apply all pending migrations to your PostgreSQL database.

## 5. Access the Application

*   **Backend API:** The backend API will be accessible at `http://localhost:3000`.
*   **Admin Frontend:** The admin frontend (if you're running it separately) will typically run on `http://localhost:3001` (check its configuration).
*   **Public SDK:** You can integrate the `frontend/sdk.js` into your website.

## 6. Stopping the Services

To stop the running services, navigate to the root directory of the project and run:

```bash
docker-compose down
```

This will stop and remove the containers, networks, and volumes defined in `docker-compose.yml`.

## Troubleshooting

*   **"Error: Cannot find module..."**: Ensure all `yarn install` commands were successful and that `node_modules` are correctly handled (especially with Docker volumes).
*   **Database connection issues**: Double-check your `DATABASE_URL` in `backend/.env` and the `db` service configuration in `docker-compose.yml`. Ensure the `db` service is healthy.
*   **Port conflicts**: If you have other services running on ports 3000, 5432, or 6379, you might need to change the port mappings in `docker-compose.yml`.