CREATE TYPE "payroll"."wage_recurrence_v2" AS ENUM('monthly', 'yearly', 'one_time');

--> statement-breakpoint
CREATE TABLE "payroll"."wage_type_recurrences" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "wage_type_id" uuid NOT NULL,
  "recurrence" "payroll"."wage_recurrence_v2" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."wage_type_recurrences" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "templates"."wage_type_recurrences" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "wage_type_id" uuid NOT NULL,
  "recurrence" "payroll"."wage_recurrence_v2" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "templates"."wage_type_recurrences" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "payroll"."wages"
DROP CONSTRAINT "wages_one_time_single_day";

--> statement-breakpoint
ALTER TABLE "payroll"."wages"
ALTER COLUMN "recurrence"
SET DATA TYPE "payroll"."wage_recurrence_v2" USING "recurrence"::text::"payroll"."wage_recurrence_v2";

--> statement-breakpoint
CREATE UNIQUE INDEX "wage_type_recurrences_wage_type_recurrence_uidx" ON "payroll"."wage_type_recurrences" ("wage_type_id", "recurrence");

--> statement-breakpoint
CREATE UNIQUE INDEX "wage_type_recurrences_templates_wage_type_recurrence_uidx" ON "templates"."wage_type_recurrences" ("wage_type_id", "recurrence");

--> statement-breakpoint
ALTER TABLE "payroll"."wage_type_recurrences"
ADD CONSTRAINT "wage_type_recurrences_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."wage_type_recurrences"
ADD CONSTRAINT "wage_type_recurrences_wage_type_id_wage_types_id_fkey" FOREIGN KEY ("wage_type_id") REFERENCES "payroll"."wage_types" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "templates"."wage_type_recurrences"
ADD CONSTRAINT "wage_type_recurrences_wage_type_id_wage_types_id_fkey" FOREIGN KEY ("wage_type_id") REFERENCES "templates"."wage_types" ("id");

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_select_policy" ON "payroll"."wage_type_recurrences" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."wage_type_recurrences"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_update_policy" ON "payroll"."wage_type_recurrences" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."wage_type_recurrences"."organization_id" IN (
      SELECT
        m.organization_id
      FROM
        core.memberships m
        JOIN core.organizations o ON o.id = m.organization_id
      WHERE
        m.user_id = auth.current_user_id ()
        AND m.role IN ('admin', 'accountant')
        AND core.organization_is_not_deleted (o.deleted_at)
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_delete_policy" ON "payroll"."wage_type_recurrences" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."wage_type_recurrences"."organization_id" IN (
    SELECT
      m.organization_id
    FROM
      core.memberships m
      JOIN core.organizations o ON o.id = m.organization_id
    WHERE
      m.user_id = auth.current_user_id ()
      AND m.role IN ('admin', 'accountant')
      AND core.organization_is_not_deleted (o.deleted_at)
  )
);

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_insert_policy" ON "payroll"."wage_type_recurrences" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."wage_type_recurrences"."organization_id" IN (
      SELECT
        m.organization_id
      FROM
        core.memberships m
        JOIN core.organizations o ON o.id = m.organization_id
      WHERE
        m.user_id = auth.current_user_id ()
        AND m.role IN ('admin', 'accountant')
        AND core.organization_is_not_deleted (o.deleted_at)
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_subscription_policy" ON "payroll"."wage_type_recurrences" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."wage_type_recurrences"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."wage_type_recurrences"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_templates_select_policy" ON "templates"."wage_type_recurrences" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (true);

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_templates_insert_policy" ON "templates"."wage_type_recurrences" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (false);

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_templates_update_policy" ON "templates"."wage_type_recurrences" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_templates_delete_policy" ON "templates"."wage_type_recurrences" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (false);

--> statement-breakpoint
DROP TYPE "payroll"."wage_recurrence";
