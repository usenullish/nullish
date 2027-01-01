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
DROP VIEW "ledger"."account_balances";

--> statement-breakpoint
DROP VIEW "ledger"."balance_sheet";

--> statement-breakpoint
DROP VIEW "ledger"."income_statement";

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
ADD CONSTRAINT "account_aggregates_period_id_periods_id_fkey" FOREIGN KEY ("period_id") REFERENCES "ledger"."periods" ("id");

--> statement-breakpoint
CREATE VIEW "ledger"."account_balances"
WITH
  (security_barrier = true) AS (
    select
      "ledger"."account_aggregates"."organization_id",
      "ledger"."account_aggregates"."period_id",
      "ledger"."accounts"."id" as "account_id",
      "ledger"."accounts"."parent_id",
      "ledger"."accounts"."code",
      "ledger"."accounts"."name",
      "ledger"."accounts"."type",
      (sum("ledger"."account_aggregates"."total_debit"))::numeric(78, 0) as "total_debit",
      (sum("ledger"."account_aggregates"."total_credit"))::numeric(78, 0) as "total_credit",
      (
        CASE
          WHEN "ledger"."accounts"."type" = 'asset'
          OR "ledger"."accounts"."type" = 'expense' THEN sum("ledger"."account_aggregates"."total_debit") - sum("ledger"."account_aggregates"."total_credit")
          ELSE sum("ledger"."account_aggregates"."total_credit") - sum("ledger"."account_aggregates"."total_debit")
        END
      )::numeric(78, 0) as "balance"
    from
      "ledger"."account_aggregates"
      cross join lateral (
        WITH RECURSIVE
          account_closure AS (
            -- Base case: The account maps to itself
            SELECT
              "ledger"."accounts"."id" AS ancestor_id,
              "ledger"."accounts"."parent_id" AS parent_id
            FROM
              "ledger"."accounts"
            WHERE
              "ledger"."accounts"."id" = "ledger"."account_aggregates"."account_id"
            UNION ALL
            -- Recursive step: Step up the tree using parent_id
            SELECT
              curr.id AS ancestor_id,
              curr.parent_id
            FROM
              account_closure child
              JOIN "ledger"."accounts" curr ON curr.id = child.parent_id
          )
        SELECT
          ancestor_id
        FROM
          account_closure
      ) AS account_closure
      inner join "ledger"."accounts" on "ledger"."accounts"."id" = account_closure.ancestor_id
    where
      "ledger"."account_aggregates"."organization_id" IN (
        SELECT
          organization_id
        FROM
          core.memberships
        WHERE
          user_id = auth.current_user_id ()
      )
    group by
      "ledger"."account_aggregates"."organization_id",
      "ledger"."account_aggregates"."period_id",
      "ledger"."accounts"."id"
    having
      (
        (
          sum("ledger"."account_aggregates"."total_debit") != 0
        )
        or (
          sum("ledger"."account_aggregates"."total_credit") != 0
        )
      )
    order by
      "ledger"."accounts"."code"
  );

--> statement-breakpoint
CREATE VIEW "ledger"."balance_sheet"
WITH
  (security_barrier = true) AS (
    select
      "organization_id",
      "period_id",
      "account_id",
      "parent_id",
      "code",
      "name",
      "type",
      "total_debit",
      "total_credit",
      "balance"
    from
      "ledger"."account_balances"
    where
      (
        (
          "account_balances"."type" in ('asset', 'liability', 'equity')
        )
        and ("account_balances"."balance" != 0)
      )
    order by
      "account_balances"."code"
  );

--> statement-breakpoint
CREATE VIEW "ledger"."income_statement"
WITH
  (security_barrier = true) AS (
    select
      "organization_id",
      "period_id",
      "account_id",
      "parent_id",
      "code",
      "name",
      "type",
      "total_debit",
      "total_credit",
      "balance"
    from
      "ledger"."account_balances"
    where
      (
        (
          "account_balances"."type" in ('income', 'expense')
        )
        and ("account_balances"."balance" != 0)
      )
    order by
      "account_balances"."code"
  );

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
