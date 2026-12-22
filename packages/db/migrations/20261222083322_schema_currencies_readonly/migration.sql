ALTER TABLE "core"."currencies" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "currencies_select_policy" ON "core"."currencies" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (true);

--> statement-breakpoint
CREATE POLICY "currencies_insert_policy" ON "core"."currencies" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (false);

--> statement-breakpoint
CREATE POLICY "currencies_update_policy" ON "core"."currencies" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "currencies_delete_policy" ON "core"."currencies" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (false);
