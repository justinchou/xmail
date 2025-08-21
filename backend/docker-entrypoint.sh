#!/bin/sh

# 如果任何命令失败,立即退出脚本
set -e

echo "Applying database migrations..."
# 使用 yarn workspace 在 backend 工作区内执行 prisma 命令
yarn workspace backend prisma migrate deploy

echo "Seeding database..."
# 运行定义在 backend/package.json 中的 "seed" 脚本
yarn workspace backend run seed

# 执行传递给此脚本的命令 (即 Dockerfile 中的 CMD)
echo "Starting the application..."
exec "$@"
