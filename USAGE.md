# Xmail Comments Service - Usage Guide (MVP)

This document provides step-by-step instructions on how to run and test the Minimum Viable Product (MVP) of the Xmail comments service locally.

## Prerequisites

- Docker and Docker Compose
- Node.js (v16 or higher)
- `curl` for testing API endpoints
- A code editor to modify the HTML file

## Step-by-Step Testing Instructions

### Step 1: Start the Backend Services

First, we need to start the database (PostgreSQL and Redis) and the backend API server.

1. **Start the Database**: Open your terminal in the project root and run the Docker containers.

   ```bash
   docker-compose up -d
   ```

   This will start a PostgreSQL database and a Redis instance in the background.

2. **Start the API Server**: In the same terminal, start the Node.js server.

   ```bash
   node backend/index.js &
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

3. **Replace the placeholder values** `YOUR_SITE_ID` and `YOUR_API_KEY` with the `siteId` and `apiKey` you copied from Step 2.

   ```javascript
   // Before
   XmailComments.init({
     selector: "#xmail-comments",
     siteId: "YOUR_SITE_ID", // <-- REPLACE
     apiKey: "YOUR_API_KEY", // <-- REPLACE
   });

   // After (Example)
   XmailComments.init({
     selector: "#xmail-comments",
     siteId: "clv3...some_unique_id...t72",
     apiKey: "clv3...another_unique_id...p73",
   });
   ```

### Step 4: Run the Frontend Server

To view the `index.html` page correctly in your browser, you need to serve it from a simple web server.

1. **Start the Server**: In your terminal (from the project root), run the following command:

   ```bash
   python3 -m http.server -d frontend 8000
   ```

   This starts a web server for the `frontend` directory on port 8000.

### Step 5: Test the Application

You're all set!

1. **Open your web browser** and navigate to:
   [http://localhost:8000](http://localhost:8000)

2. You should see the "Test Website" page with a "Leave a Comment" section.

3. **Write a comment** in the text area and click "Submit".

4. Your comment should appear in the list below, timestamped and saved to your PostgreSQL database.

You have successfully tested the complete end-to-end flow of the MVP!
