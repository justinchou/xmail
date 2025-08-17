/*
  Warnings:

  - You are about to drop the column `webhookUrl` on the `Site` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "public"."Site" DROP COLUMN "webhookUrl",
ADD COLUMN     "slackWebhookKey" TEXT,
ADD COLUMN     "telegramWebhookKey" TEXT;
