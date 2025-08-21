/*
  Warnings:

  - The `status` column on the `Message` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "public"."MessageStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "public"."Message" ADD COLUMN     "visitorId" TEXT,
DROP COLUMN "status",
ADD COLUMN     "status" "public"."MessageStatus" NOT NULL DEFAULT 'PENDING';

-- CreateIndex
CREATE INDEX "Message_visitorId_idx" ON "public"."Message"("visitorId");
