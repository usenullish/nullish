CREATE TYPE "core"."vat_declaration_box" AS ENUM('220', '221', '225', '230', '280');

--> statement-breakpoint
ALTER TABLE "core"."vat_rates"
ADD COLUMN "declaration_box" "core"."vat_declaration_box";

--> statement-breakpoint
ALTER TABLE "templates"."vat_rates"
ADD COLUMN "declaration_box" "core"."vat_declaration_box";
