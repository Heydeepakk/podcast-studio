-- AlterTable
ALTER TABLE "Talent" ADD COLUMN     "youtubeVideos" INTEGER,
ADD COLUMN     "youtubeViews" BIGINT,
ADD COLUMN     "instagramPosts" INTEGER,
ADD COLUMN     "statsSyncedAt" TIMESTAMP(3),
ADD COLUMN     "statsError" TEXT;
