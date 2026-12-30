ALTER TABLE "billing"."clients"
ADD COLUMN "building_number" varchar(16);

--> statement-breakpoint
ALTER TABLE "payroll"."employees"
ADD COLUMN "building_number" varchar(16);

--> statement-breakpoint
ALTER TABLE "core"."organizations"
ADD COLUMN "building_number" varchar(16);
