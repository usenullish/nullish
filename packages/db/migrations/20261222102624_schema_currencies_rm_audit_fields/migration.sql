ALTER TABLE "core"."currencies"
DROP COLUMN "created_at";

--> statement-breakpoint
ALTER TABLE "core"."currencies"
DROP COLUMN "updated_at";

--> statement-breakpoint
ALTER TABLE "core"."currencies"
DROP COLUMN "version";
