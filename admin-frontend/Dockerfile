# Use an official Node.js runtime as a parent image
FROM node:20-alpine

# Set the working directory in the container
WORKDIR /app/admin-frontend

# Copy package.json and yarn.lock for dependency installation
# Use a wildcard to copy both package.json and yarn.lock from the root and admin-frontend directories
COPY package.json yarn.lock ./../
COPY admin-frontend/package.json ./

# Install dependencies
# Use yarn install --frozen-lockfile to ensure reproducible builds
# Since it's a workspace, install all workspaces first, then build the admin-frontend
RUN yarn install --frozen-lockfile

# Copy the admin-frontend's source code
COPY admin-frontend/ .

# Build the admin-frontend application (if there's a build step, e.g., TypeScript compilation)
# Assuming no build step for now, as it's direct Node.js
# If there was a build step, it would be something like:
# RUN yarn workspace admin-frontend build

# Expose the port the app runs on
EXPOSE 3001

# Define the command to run the app
CMD ["yarn", "workspace", "admin-frontend", "start"]