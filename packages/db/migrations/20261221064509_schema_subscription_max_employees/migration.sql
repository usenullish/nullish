ALTER TABLE "instance"."instance_rules"
ADD COLUMN "max_employees" integer;

--> statement-breakpoint
ALTER TABLE "subscription"."plan_rules"
ADD COLUMN "max_employees" integer;

--> statement-breakpoint
ALTER TABLE "instance"."instance_rules"
ADD CONSTRAINT "instance_rules_max_employees_positive" CHECK ("max_employees" >= 1);

--> statement-breakpoint
ALTER TABLE "subscription"."plan_rules"
ADD CONSTRAINT "plan_rules_max_employees_positive" CHECK ("max_employees" >= 1);
