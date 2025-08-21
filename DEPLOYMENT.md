# 部署指南

本文档提供了将 XMAIL 平台部署到生产环境的详细步骤.

## 概述

XMAIL 平台被设计为一组通过 Docker 容器运行的服务. 推荐的部署方式是使用 Docker Compose, 并配合一个反向代理 (如 Nginx) 来处理流量路由和 SSL/TLS 加密.

---

## 1. 服务器要求

在开始之前, 请确保你的服务器满足以下要求:
*   一个现代的 Linux 发行版 (如 Ubuntu 22.04).
*   Docker 和 Docker Compose 已安装.
*   Git 已安装.
*   一个指向你服务器IP地址的域名 (例如 `yourdomain.com`) 和一个API子域名 (例如 `api.yourdomain.com`).

---

## 2. 生产环境配置

**步骤 2.1: 克隆代码库**
```bash
git clone <your-repository-url>
cd xmail
```

**步骤 2.2: 配置后端**

后端服务需要一个 `.env` 文件来存储敏感配置.

```bash
# 从示例文件复制
cp backend/.env.example backend/.env
```

然后, 编辑 `backend/.env` 文件, **为生产环境修改以下值**:

```env
# 1. 数据库连接
# 强烈建议使用外部管理的数据库 (如 AWS RDS, Google Cloud SQL).
# 修改此连接字符串以指向你的生产数据库.
DATABASE_URL="postgresql://USER:PASSWORD@YOUR_PROD_DB_HOST:5432/xmaildb?schema=public"

# 2. JWT 密钥
# 必须使用一个长而随机的字符串以保证安全.
# 你可以使用 openssl rand -hex 32 来生成一个.
JWT_SECRET="GENERATE_A_STRONG_AND_RANDOM_SECRET_KEY"

# 3. 管理员账户
# 设置一个安全的管理员邮箱和密码.
ADMIN_EMAIL="admin@yourdomain.com"
ADMIN_PASSWORD="CHOOSE_A_VERY_STRONG_PASSWORD"
```

**步骤 2.3: 配置前端**

前端应用需要知道后端API的公开地址. 创建一个 `.env` 文件来配置它.

```bash
# 在 admin-frontend 目录下创建 .env 文件
touch admin-frontend/.env
```

在 `admin-frontend/.env` 文件中加入以下内容, 将URL替换为你的API域名:

```env
# React App 将使用这个变量来确定API服务器的地址
REACT_APP_API_BASE_URL=https://api.yourdomain.com
```

---

## 3. 构建与启动

配置完成后, 你可以使用 Docker Compose 来构建和启动所有服务.

```bash
# 1. 构建生产镜像
# Docker 会根据 Dockerfile 和 .env 文件构建生产就绪的镜像.
docker-compose build

# 2. 启动服务
# -d 参数使容器在后台 (detached mode) 运行.
docker-compose up -d
```

此时, `backend` 和 `admin-frontend` 容器应该正在运行. 你可以通过 `docker-compose ps` 来检查它们的状态.

### 步骤 3.1: 数据库自动初始化

当你首次启动 `backend` 服务时, 它会自动执行以下操作:
1.  **数据库迁移**: 运行 `prisma migrate deploy`, 将所有挂起的迁移应用到你的生产数据库, 确保数据库 schema 是最新的.
2.  **数据填充**: 运行 `prisma db seed`, 根据 `prisma/seed.js` 文件填充初始数据 (例如, 创建默认的管理员账户).

你可以在 `docker-compose logs -f backend` 的日志中观察到此过程. 此自动化步骤确保了每次部署时数据库都处于正确的状态, 无需手动干预.

---

## 4. 使用反向代理 (Nginx)

直接暴露应用端口是不安全的. 建议使用像 Nginx 这样的反向代理来管理公共流量并启用HTTPS.

**步骤 4.1: 安装 Nginx**
```bash
sudo apt update
sudo apt install nginx
```

**步骤 4.2: 配置 Nginx**

创建一个新的 Nginx 配置文件:
```bash
sudo nano /etc/nginx/sites-available/xmail
```

将以下配置粘贴进去, 并将 `yourdomain.com` 和 `api.yourdomain.com` 替换为你的域名.

```nginx
# API Server Block
server {
    listen 80;
    server_name api.yourdomain.com;

    location / {
        proxy_pass http://localhost:8000; # 后端容器的端口
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}

# Frontend Admin Panel Block
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3001; # 前端容器的端口
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

**步骤 4.3: 启用配置**
```bash
# 创建软链接以启用该站点
sudo ln -s /etc/nginx/sites-available/xmail /etc/nginx/sites-enabled/

# 测试 Nginx 配置语法
sudo nginx -t

# 重启 Nginx 使配置生效
sudo systemctl restart nginx
```

**步骤 4.4: 启用 HTTPS (推荐)**

使用 Certbot 和 Let's Encrypt 为你的域名免费添加 SSL 证书.
```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx
```
Certbot 会自动修改你的 Nginx 配置以启用 HTTPS.

---

## 5. 数据库

`docker-compose.yml` 中包含的数据库服务非常适合开发和测试, 但**不推荐用于生产环境**.

为了数据的安全, 可靠性和可扩展性, 请考虑使用云服务提供商的托管数据库服务, 例如:
*   Amazon RDS for PostgreSQL
*   Google Cloud SQL for PostgreSQL
*   DigitalOcean Managed Databases

当使用外部数据库时, 请确保更新 `backend/.env` 文件中的 `DATABASE_URL` 指向正确的主机.
