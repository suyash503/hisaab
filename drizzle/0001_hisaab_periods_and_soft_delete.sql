CREATE TABLE "periods" (
	"id" serial PRIMARY KEY NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"closed_by" integer
);
--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "period_id" integer;--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "expenses" ADD COLUMN "deleted_by" integer;--> statement-breakpoint
ALTER TABLE "settlements" ADD COLUMN "period_id" integer;--> statement-breakpoint
ALTER TABLE "settlements" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "settlements" ADD COLUMN "deleted_by" integer;--> statement-breakpoint
-- Hand-written backfill: open the first hisaab at the earliest existing entry (or now),
-- attach every existing entry to it, then make period_id required. Nothing is deleted.
INSERT INTO "periods" ("started_at")
SELECT LEAST(
  now(),
  COALESCE((SELECT min("created_at") FROM "expenses"), now()),
  COALESCE((SELECT min("created_at") FROM "settlements"), now())
);--> statement-breakpoint
UPDATE "expenses" SET "period_id" = (SELECT min("id") FROM "periods") WHERE "period_id" IS NULL;--> statement-breakpoint
UPDATE "settlements" SET "period_id" = (SELECT min("id") FROM "periods") WHERE "period_id" IS NULL;--> statement-breakpoint
ALTER TABLE "expenses" ALTER COLUMN "period_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "settlements" ALTER COLUMN "period_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "periods" ADD CONSTRAINT "periods_closed_by_members_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "periods_one_open" ON "periods" USING btree ((true)) WHERE "periods"."closed_at" is null;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_period_id_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."periods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_deleted_by_members_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settlements" ADD CONSTRAINT "settlements_period_id_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."periods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settlements" ADD CONSTRAINT "settlements_deleted_by_members_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."members"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "expenses_period_idx" ON "expenses" USING btree ("period_id");--> statement-breakpoint
CREATE INDEX "settlements_period_idx" ON "settlements" USING btree ("period_id");