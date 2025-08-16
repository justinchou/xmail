# Xmail Comments Service - Usage Guide (MVP)

This document provides step-by-step instructions on how to run and test the Minimum Viable Product (MVP) of the Xmail comments service locally.

## Prerequisites

- Docker and Docker Compose
- Node.js (v16 or higher)
- `curl` for testing API endpoints
- A code editor to modify the HTML file
- Google reCAPTCHA v3 Site Key and Secret Key (optional, but recommended for anti-spam)

## Step-by-Step Testing Instructions

### Step 1: Start the Backend Services

First, we need to start the database (PostgreSQL and Redis) and the backend API server.

1. **Start the Database**: Open your terminal in the project root and run the Docker containers.

   ```bash
   docker-compose up -d
   ```

   This will start a PostgreSQL database and a Redis instance in the background.

2. **Configure reCAPTCHA (Optional but Recommended)**:

   - Go to the [Google reCAPTCHA Admin Console](https://www.google.com/recaptcha/admin).
   - Register a new site (choose **reCAPTCHA v3**).
   - Copy the **Secret Key**.
   - Open `backend/.env` and replace `YOUR_RECAPTCHA_SECRET_KEY` with your actual Secret Key.

   ```txt
   RECAPTCHA_SECRET_KEY=your_actual_secret_key_here
   ```

   **Remember to restart your backend server after updating this file.**

3. **Start the API Server**: In the same terminal, start the Node.js server.

   ```bash
   yarn start:backend &
   ```

   You should see a message like `Server is running on http://localhost:3000`. The `&` runs the process in the background.

### Step 2: Create Your Site and Get an API Key

The system is multi-tenant, meaning it can handle multiple websites. Each website is a "site" in the database and has its own API key.

1. **Run the Setup Command**: Use `curl` to send a request to the internal setup endpoint to create a new site.

   ```bash
   curl -X POST -H "Content-Type: application/json" -d '{"name": "My Test Site"}' http://localhost:3000/internal/setup/site
   ```

2. **Copy Your Credentials**: The response will look like this. **Copy the `siteId` and `apiKey` values**, as you will need them in the next step.

   ```json
   {
     "message": "Site created successfully! Save this API Key.",
     "siteId": "clv3...some_unique_id...t72",
     "apiKey": "clv3...another_unique_id...p73"
   }
   ```

### Step 3: Configure the Frontend

Now, you need to tell the frontend test page which site to connect to.

1. **Open `frontend/index.html`** in your code editor.

2. **Find the `XmailComments.init` script** at the bottom of the file.

3. **Replace the placeholder values** `YOUR_SITE_ID`, `YOUR_API_KEY`, and `YOUR_RECAPTCHA_SITE_KEY` with the values you obtained.

   - `siteId` and `apiKey` are from Step 2.
   - `recaptchaSiteKey` is your **Site Key** from Google reCAPTCHA (from Step 1.2).

   ```javascript
   // Before
   XmailComments.init({
     selector: "#xmail-comments",
     siteId: "YOUR_SITE_ID", // <-- REPLACE
     apiKey: "YOUR_API_KEY", // <-- REPLACE
     recaptchaSiteKey: "YOUR_RECAPTCHA_SITE_KEY", // <-- REPLACE (e.g., from Google reCAPTCHA v3)
   });

   // After (Example)
   XmailComments.init({
     apiBase: "http://localhost:3000/api", // New: API base URL
     selector: "#xmail-comments",
     siteId: "clv3...some_unique_id...t72",
     apiKey: "clv3...another_unique_id...p73",
     recaptchaSiteKey: "6Le...your_site_key...c", // Example reCAPTCHA Site Key
   });
   ```

### Step 4: Run the Frontend Servers

To view the application correctly in your browser, you need to serve both the Admin Frontend and the Frontend Test Page.

1. **Start the Admin Frontend**: In a **new terminal** (from the project root), run:

   ```bash
   PORT=3001 yarn start:admin
   ```

   This will start the Admin Frontend development server on `http://localhost:3001`.

2. **Start the Frontend Test Server**: In **another new terminal** (from the project root), run:

   ```bash
   python3 -m http.server -d frontend 8000
   ```

   This starts a web server for the `frontend` directory on `http://localhost:8000`.

### Step 5: Test the Application

You're all set!

1. **Open your web browser** and navigate to the Admin Frontend:
   [http://localhost:3001](http://localhost:3001)

   - Register and log in.
   - Create a new site and copy its `siteId` and `apiKey`.

2. **Open a new tab** and navigate to the Frontend Test Page:
   [http://localhost:8000](http://localhost:8000)

   - Ensure you've updated `frontend/index.html` with the `siteId`, `apiKey`, and `recaptchaSiteKey` from Step 3.
   - Write a comment in the text area and click "Submit".

3. **Verify in Admin Frontend**: Go back to `http://localhost:3001`, select your site, and you should see the new comment. Try changing its status or deleting it.

You have successfully tested the complete end-to-end flow of the MVP!
