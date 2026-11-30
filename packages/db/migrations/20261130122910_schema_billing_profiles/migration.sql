CREATE TABLE "billing"."profile_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "profile_id" uuid NOT NULL,
  "account_id" uuid NOT NULL,
  "purpose" "ledger"."system_account_purpose" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "profile_accounts_purpose_default_income" CHECK ("purpose" = 'default_income')
);

--> statement-breakpoint
ALTER TABLE "billing"."profile_accounts" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "billing"."profile_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "profile_id" uuid NOT NULL,
  "payment_term_days" integer,
  "vat_rate_id" uuid,
  "bank_relation_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "profile_settings_payment_term_days_non_negative" CHECK ("payment_term_days" >= 0)
);

--> statement-breakpoint
ALTER TABLE "billing"."profile_settings" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "billing"."profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "client_id" uuid NOT NULL,
  "name" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "profiles_name_not_blank" CHECK (btrim("name") <> '')
);

--> statement-breakpoint
ALTER TABLE "billing"."profiles" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE UNIQUE INDEX "profile_accounts_profile_purpose_uidx" ON "billing"."profile_accounts" ("profile_id", "purpose");

--> statement-breakpoint
CREATE UNIQUE INDEX "profile_settings_profile_uidx" ON "billing"."profile_settings" ("profile_id");

--> statement-breakpoint
ALTER TABLE "billing"."profile_accounts"
ADD CONSTRAINT "profile_accounts_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "billing"."profile_accounts"
ADD CONSTRAINT "profile_accounts_profile_id_profiles_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "billing"."profiles" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "billing"."profile_accounts"
ADD CONSTRAINT "profile_accounts_account_id_accounts_id_fkey" FOREIGN KEY ("account_id") REFERENCES "ledger"."accounts" ("id");

--> statement-breakpoint
ALTER TABLE "billing"."profile_settings"
ADD CONSTRAINT "profile_settings_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "billing"."profile_settings"
ADD CONSTRAINT "profile_settings_profile_id_profiles_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "billing"."profiles" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "billing"."profile_settings"
ADD CONSTRAINT "profile_settings_vat_rate_id_vat_rates_id_fkey" FOREIGN KEY ("vat_rate_id") REFERENCES "core"."vat_rates" ("id");

--> statement-breakpoint
ALTER TABLE "billing"."profile_settings"
ADD CONSTRAINT "profile_settings_bank_relation_id_bank_relations_id_fkey" FOREIGN KEY ("bank_relation_id") REFERENCES "core"."bank_relations" ("id");

--> statement-breakpoint
ALTER TABLE "billing"."profiles"
ADD CONSTRAINT "profiles_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "billing"."profiles"
ADD CONSTRAINT "profiles_client_id_clients_id_fkey" FOREIGN KEY ("client_id") REFERENCES "billing"."clients" ("id") ON DELETE CASCADE;

--> statement-breakpoint
CREATE POLICY "profile_accounts_select_policy" ON "billing"."profile_accounts" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "billing"."profile_accounts"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "profile_accounts_update_policy" ON "billing"."profile_accounts" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "billing"."profile_accounts"."organization_id" IN (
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
CREATE POLICY "profile_accounts_delete_policy" ON "billing"."profile_accounts" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "billing"."profile_accounts"."organization_id" IN (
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
CREATE POLICY "profile_accounts_insert_policy" ON "billing"."profile_accounts" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "billing"."profile_accounts"."organization_id" IN (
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
CREATE POLICY "profile_accounts_subscription_policy" ON "billing"."profile_accounts" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("billing"."profile_accounts"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("billing"."profile_accounts"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "profile_settings_select_policy" ON "billing"."profile_settings" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "billing"."profile_settings"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "profile_settings_update_policy" ON "billing"."profile_settings" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "billing"."profile_settings"."organization_id" IN (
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
CREATE POLICY "profile_settings_delete_policy" ON "billing"."profile_settings" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "billing"."profile_settings"."organization_id" IN (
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
CREATE POLICY "profile_settings_insert_policy" ON "billing"."profile_settings" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "billing"."profile_settings"."organization_id" IN (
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
CREATE POLICY "profile_settings_subscription_policy" ON "billing"."profile_settings" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("billing"."profile_settings"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("billing"."profile_settings"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "profiles_select_policy" ON "billing"."profiles" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "billing"."profiles"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "profiles_update_policy" ON "billing"."profiles" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "billing"."profiles"."organization_id" IN (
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
CREATE POLICY "profiles_delete_policy" ON "billing"."profiles" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "billing"."profiles"."organization_id" IN (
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
CREATE POLICY "profiles_insert_policy" ON "billing"."profiles" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "billing"."profiles"."organization_id" IN (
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
CREATE POLICY "profiles_subscription_policy" ON "billing"."profiles" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("billing"."profiles"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("billing"."profiles"."organization_id")
  );
