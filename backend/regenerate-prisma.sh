#!/bin/bash

NAME=$1

if [ -z "$NAME" ]; then
  echo "Usage: $0 <migration_name>"
  exit 1
fi

# Generate a new Prisma migration sql
docker compose -f docker-compose.dev.yml exec -it backend npx prisma migrate dev --name $NAME

# Apply the migration to the database
docker compose -f docker-compose.dev.yml exec backend npx prisma migrate deploy

# Generate Prisma client
docker compose -f docker-compose.dev.yml exec backend npx prisma generate

# Restart the backend service to apply changes
docker compose -f docker-compose.dev.yml restart backend