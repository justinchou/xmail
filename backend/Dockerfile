# Use an official Node.js runtime as a parent image
FROM node:20-alpine

# Set the working directory in the container
WORKDIR /app/backend

# Copy package.json and yarn.lock for dependency installation
# Use a wildcard to copy both package.json and yarn.lock from the root and backend directories
COPY package.json yarn.lock ./../
COPY backend/package.json ./

# Install dependencies
# Use yarn install --frozen-lockfile to ensure reproducible builds
# Since it's a workspace, install all workspaces first, then build the backend
RUN yarn install --frozen-lockfile

# Copy the rest of the application code
COPY . .

# Build the backend application (if there's a build step, e.g., TypeScript compilation)
# Assuming no build step for now, as it's direct Node.js
# If there was a build step, it would be something like:
# RUN yarn workspace backend build

# Expose the port the app runs on
EXPOSE 3000

# Define the command to run the app
CMD ["yarn", "workspace", "backend", "start"]