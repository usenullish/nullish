CREATE TABLE "ledger"."account_aggregates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "account_id" uuid NOT NULL,
  "period_id" uuid NOT NULL,
  "total_debit" numeric(78, 0) DEFAULT '0' NOT NULL,
  "total_credit" numeric(78, 0) DEFAULT '0' NOT NULL,
  CONSTRAINT "account_aggregates_account_period_uq" UNIQUE ("account_id", "period_id")
);

--> statement-breakpoint
ALTER TABLE "ledger"."account_aggregates" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE INDEX "account_aggregates_org_period_idx" ON "ledger"."account_aggregates" ("organization_id", "period_id");

--> statement-breakpoint
ALTER TABLE "ledger"."account_aggregates"
ADD CONSTRAINT "account_aggregates_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "ledger"."account_aggregates"
ADD CONSTRAINT "account_aggregates_account_id_accounts_id_fkey" FOREIGN KEY ("account_id") REFERENCES "ledger"."accounts" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "ledger"."account_aggregates"
ADD CONSTRAINT "account_aggregates_period_id_periods_id_fkey" FOREIGN KEY ("period_id") REFERENCES "ledger"."periods" ("id") ON DELETE CASCADE;

--> statement-breakpoint
CREATE POLICY "account_aggregates_select_policy" ON "ledger"."account_aggregates" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "ledger"."account_aggregates"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );
