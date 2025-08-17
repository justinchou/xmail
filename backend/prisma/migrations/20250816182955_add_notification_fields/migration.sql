-- AlterTable
ALTER TABLE "public"."Site" ADD COLUMN     "enableEmailNotifications" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "webhookUrl" TEXT;
