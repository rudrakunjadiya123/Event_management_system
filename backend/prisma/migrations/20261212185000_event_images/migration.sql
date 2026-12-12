ALTER TABLE "Event" ADD COLUMN "imageKey" VARCHAR(41);

CREATE UNIQUE INDEX "Event_imageKey_key" ON "Event"("imageKey");
