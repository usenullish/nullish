CREATE SCHEMA "payroll";

--> statement-breakpoint
CREATE TYPE "payroll"."civil_status" AS ENUM(
  'unknown',
  'single',
  'married',
  'widowed',
  'divorced',
  'separated',
  'registered_partnership',
  'partnership_dissolved_by_law',
  'partnership_dissolved_by_death',
  'partnership_dissolved_by_declaration_of_lost'
);

--> statement-breakpoint
CREATE TYPE "payroll"."legal_sex" AS ENUM('female', 'male');

--> statement-breakpoint
CREATE TYPE "payroll"."residence_category" AS ENUM(
  'short_term',
  'annual',
  'settled',
  'resident_with_gainful_employment',
  'cross_border',
  'asylum_seeker',
  'need_for_protection',
  'provisionally_admitted',
  'notification_procedure_90_days',
  'notification_procedure_120_days',
  'others_not_swiss'
);

--> statement-breakpoint
CREATE TYPE "payroll"."working_time" AS ENUM('steady', 'unsteady');

--> statement-breakpoint
CREATE TABLE "payroll"."employees" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "number" integer DEFAULT 0 NOT NULL,
  "social_insurance_number" varchar(16),
  "last_name" text NOT NULL,
  "first_name" text NOT NULL,
  "legal_sex" "payroll"."legal_sex" NOT NULL,
  "born_on" date NOT NULL,
  "nationality" varchar(2) NOT NULL,
  "civil_status" "payroll"."civil_status" NOT NULL,
  "civil_status_on" date NOT NULL,
  "residence_category" "payroll"."residence_category",
  "care_of" text,
  "address" text,
  "postal_code" text NOT NULL,
  "city" text NOT NULL,
  "country" varchar(2) NOT NULL,
  "subdivision" varchar(6),
  "language" varchar(2) NOT NULL,
  "email" text,
  "phone" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "employees_number_positive" CHECK ("number" > 0),
  CONSTRAINT "employees_social_insurance_number_format" CHECK (
    "social_insurance_number" ~ '^756\.\d{4}\.\d{4}\.\d{2}$'
  ),
  CONSTRAINT "employees_last_name_not_blank" CHECK (btrim("last_name") <> ''),
  CONSTRAINT "employees_first_name_not_blank" CHECK (btrim("first_name") <> ''),
  CONSTRAINT "employees_nationality_format" CHECK ("nationality" ~ '^([A-Z]{2}|11|22)$'),
  CONSTRAINT "employees_residence_category_unless_swiss" CHECK (
    ("nationality" = 'CH') = ("residence_category" IS NULL)
  ),
  CONSTRAINT "employees_civil_status_on_after_born_on" CHECK ("civil_status_on" >= "born_on"),
  CONSTRAINT "employees_subdivision_format" CHECK (
    "subdivision" ~ '^[A-Z]{2}-[A-Z0-9]{1,3}$'
    AND left("subdivision", 2) = "country"
  ),
  CONSTRAINT "employees_subdivision_in_switzerland" CHECK (
    "country" <> 'CH'
    OR "subdivision" IS NOT NULL
  ),
  CONSTRAINT "employees_language" CHECK ("language" IN ('de', 'fr', 'it', 'en'))
);

--> statement-breakpoint
ALTER TABLE "payroll"."employees" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."employments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employee_id" uuid NOT NULL,
  "start_on" date NOT NULL,
  "end_on" date,
  "working_time" "payroll"."working_time" NOT NULL,
  "weekly_hours" numeric(5, 2),
  "activity_rate" numeric(5, 2),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "employments_end_after_start" CHECK ("end_on" >= "start_on"),
  CONSTRAINT "employments_weekly_hours_if_steady" CHECK (
    ("working_time" = 'steady') = ("weekly_hours" IS NOT NULL)
  ),
  CONSTRAINT "employments_activity_rate_if_steady" CHECK (
    ("working_time" = 'steady') = ("activity_rate" IS NOT NULL)
  ),
  CONSTRAINT "employments_weekly_hours_positive" CHECK ("weekly_hours" > 0),
  CONSTRAINT "employments_weekly_hours_max" CHECK ("weekly_hours" <= 168),
  CONSTRAINT "employments_activity_rate_positive" CHECK ("activity_rate" > 0)
);

--> statement-breakpoint
ALTER TABLE "payroll"."employments" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE UNIQUE INDEX "employees_organization_number_uidx" ON "payroll"."employees" ("organization_id", "number");

--> statement-breakpoint
CREATE UNIQUE INDEX "employees_organization_social_insurance_number_uidx" ON "payroll"."employees" ("organization_id", "social_insurance_number");

--> statement-breakpoint
CREATE INDEX "employments_employee_idx" ON "payroll"."employments" ("employee_id");

--> statement-breakpoint
ALTER TABLE "payroll"."employees"
ADD CONSTRAINT "employees_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employments"
ADD CONSTRAINT "employments_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employments"
ADD CONSTRAINT "employments_employee_id_employees_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "payroll"."employees" ("id") ON DELETE CASCADE;

--> statement-breakpoint
CREATE POLICY "employees_select_policy" ON "payroll"."employees" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."employees"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employees_update_policy" ON "payroll"."employees" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."employees"."organization_id" IN (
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
CREATE POLICY "employees_delete_policy" ON "payroll"."employees" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."employees"."organization_id" IN (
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
CREATE POLICY "employees_insert_policy" ON "payroll"."employees" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."employees"."organization_id" IN (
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
CREATE POLICY "employees_subscription_policy" ON "payroll"."employees" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."employees"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."employees"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "employments_select_policy" ON "payroll"."employments" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."employments"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employments_update_policy" ON "payroll"."employments" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."employments"."organization_id" IN (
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
CREATE POLICY "employments_delete_policy" ON "payroll"."employments" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."employments"."organization_id" IN (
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
CREATE POLICY "employments_insert_policy" ON "payroll"."employments" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."employments"."organization_id" IN (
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
CREATE POLICY "employments_subscription_policy" ON "payroll"."employments" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."employments"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."employments"."organization_id")
  );
