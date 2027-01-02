CREATE TYPE "chat"."approval_status" AS ENUM('pending', 'granted', 'denied', 'skipped');

--> statement-breakpoint
CREATE TABLE "chat"."approvals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "message_id" uuid NOT NULL,
  "status" "chat"."approval_status" DEFAULT 'pending'::"chat"."approval_status" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "chat"."approvals" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE UNIQUE INDEX "approvals_message_uidx" ON "chat"."approvals" ("message_id");

--> statement-breakpoint
ALTER TABLE "chat"."approvals"
ADD CONSTRAINT "approvals_message_id_messages_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat"."messages" ("id") ON DELETE CASCADE;

--> statement-breakpoint
CREATE POLICY "accounting_settings_caller_insert_policy" ON "core"."accounting_settings" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "accounting_settings_caller_update_policy" ON "core"."accounting_settings" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "accounting_settings_caller_delete_policy" ON "core"."accounting_settings" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "accounts_caller_insert_policy" ON "ledger"."accounts" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "accounts_caller_update_policy" ON "ledger"."accounts" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "accounts_caller_delete_policy" ON "ledger"."accounts" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "approvals_select_policy" ON "chat"."approvals" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "chat"."approvals"."message_id" IN (
      SELECT
        id
      FROM
        "chat"."messages"
      WHERE
        conversation_id IN (
          SELECT
            id
          FROM
            "chat"."conversations"
          WHERE
            user_id = auth.current_user_id ()
        )
    )
  );

--> statement-breakpoint
CREATE POLICY "approvals_insert_policy" ON "chat"."approvals" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "chat"."approvals"."message_id" IN (
      SELECT
        id
      FROM
        "chat"."messages"
      WHERE
        conversation_id IN (
          SELECT
            id
          FROM
            "chat"."conversations"
          WHERE
            user_id = auth.current_user_id ()
        )
    )
  );

--> statement-breakpoint
CREATE POLICY "approvals_update_policy" ON "chat"."approvals" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "chat"."approvals"."message_id" IN (
      SELECT
        id
      FROM
        "chat"."messages"
      WHERE
        conversation_id IN (
          SELECT
            id
          FROM
            "chat"."conversations"
          WHERE
            user_id = auth.current_user_id ()
        )
    )
    AND auth.current_caller () = 'user'
  );

--> statement-breakpoint
CREATE POLICY "bank_relations_caller_insert_policy" ON "core"."bank_relations" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "bank_relations_caller_update_policy" ON "core"."bank_relations" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "bank_relations_caller_delete_policy" ON "core"."bank_relations" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "batch_exchange_rates_caller_insert_policy" ON "payroll"."batch_exchange_rates" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batch_exchange_rates_caller_update_policy" ON "payroll"."batch_exchange_rates" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batch_exchange_rates_caller_delete_policy" ON "payroll"."batch_exchange_rates" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "batch_journal_entries_caller_insert_policy" ON "payroll"."batch_journal_entries" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batch_journal_entries_caller_update_policy" ON "payroll"."batch_journal_entries" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batch_journal_entries_caller_delete_policy" ON "payroll"."batch_journal_entries" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "batches_caller_insert_policy" ON "payroll"."batches" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batches_caller_update_policy" ON "payroll"."batches" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batches_caller_delete_policy" ON "payroll"."batches" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "billing_settings_caller_insert_policy" ON "core"."billing_settings" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "billing_settings_caller_update_policy" ON "core"."billing_settings" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "billing_settings_caller_delete_policy" ON "core"."billing_settings" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "client_billing_settings_caller_insert_policy" ON "billing"."client_billing_settings" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "client_billing_settings_caller_update_policy" ON "billing"."client_billing_settings" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "client_billing_settings_caller_delete_policy" ON "billing"."client_billing_settings" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "clients_caller_insert_policy" ON "billing"."clients" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "clients_caller_update_policy" ON "billing"."clients" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "clients_caller_delete_policy" ON "billing"."clients" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "contacts_caller_insert_policy" ON "billing"."contacts" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "contacts_caller_update_policy" ON "billing"."contacts" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "contacts_caller_delete_policy" ON "billing"."contacts" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "datasets_caller_insert_policy" ON "migration"."datasets" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "datasets_caller_update_policy" ON "migration"."datasets" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "datasets_caller_delete_policy" ON "migration"."datasets" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "document_templates_caller_insert_policy" ON "core"."document_templates" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "document_templates_caller_update_policy" ON "core"."document_templates" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "document_templates_caller_delete_policy" ON "core"."document_templates" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "bank_relations_caller_insert_policy" ON "payroll"."bank_relations" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "bank_relations_caller_update_policy" ON "payroll"."bank_relations" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "bank_relations_caller_delete_policy" ON "payroll"."bank_relations" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "employees_caller_insert_policy" ON "payroll"."employees" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employees_caller_update_policy" ON "payroll"."employees" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employees_caller_delete_policy" ON "payroll"."employees" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "employment_contributions_caller_insert_policy" ON "payroll"."employment_contributions" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employment_contributions_caller_update_policy" ON "payroll"."employment_contributions" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employment_contributions_caller_delete_policy" ON "payroll"."employment_contributions" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "employments_caller_insert_policy" ON "payroll"."employments" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employments_caller_update_policy" ON "payroll"."employments" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employments_caller_delete_policy" ON "payroll"."employments" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "exemption_waivers_caller_insert_policy" ON "payroll"."exemption_waivers" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "exemption_waivers_caller_update_policy" ON "payroll"."exemption_waivers" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "exemption_waivers_caller_delete_policy" ON "payroll"."exemption_waivers" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "individual_contribution_amounts_caller_insert_policy" ON "payroll"."individual_contribution_amounts" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "individual_contribution_amounts_caller_update_policy" ON "payroll"."individual_contribution_amounts" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "individual_contribution_amounts_caller_delete_policy" ON "payroll"."individual_contribution_amounts" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "invoice_journal_entries_caller_insert_policy" ON "billing"."invoice_journal_entries" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "invoice_journal_entries_caller_update_policy" ON "billing"."invoice_journal_entries" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "invoice_journal_entries_caller_delete_policy" ON "billing"."invoice_journal_entries" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "invoices_caller_insert_policy" ON "billing"."invoices" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "invoices_caller_update_policy" ON "billing"."invoices" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "invoices_caller_delete_policy" ON "billing"."invoices" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "journal_entries_caller_insert_policy" ON "ledger"."journal_entries" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "journal_entries_caller_update_policy" ON "ledger"."journal_entries" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "journal_entries_caller_delete_policy" ON "ledger"."journal_entries" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "lines_caller_insert_policy" ON "billing"."lines" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "lines_caller_update_policy" ON "billing"."lines" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "lines_caller_delete_policy" ON "billing"."lines" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "migrations_caller_insert_policy" ON "migration"."migrations" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "migrations_caller_update_policy" ON "migration"."migrations" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "migrations_caller_delete_policy" ON "migration"."migrations" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "movement_journal_entries_caller_insert_policy" ON "banking"."movement_journal_entries" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "movement_journal_entries_caller_update_policy" ON "banking"."movement_journal_entries" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "movement_journal_entries_caller_delete_policy" ON "banking"."movement_journal_entries" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "movements_caller_insert_policy" ON "banking"."movements" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "movements_caller_update_policy" ON "banking"."movements" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "movements_caller_delete_policy" ON "banking"."movements" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "contacts_caller_insert_policy" ON "core"."contacts" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "contacts_caller_update_policy" ON "core"."contacts" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "contacts_caller_delete_policy" ON "core"."contacts" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "organization_contribution_rates_caller_insert_policy" ON "payroll"."organization_contribution_rates" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "organization_contribution_rates_caller_update_policy" ON "payroll"."organization_contribution_rates" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "organization_contribution_rates_caller_delete_policy" ON "payroll"."organization_contribution_rates" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "payroll_settings_caller_insert_policy" ON "core"."payroll_settings" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payroll_settings_caller_update_policy" ON "core"."payroll_settings" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payroll_settings_caller_delete_policy" ON "core"."payroll_settings" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "individual_contributions_caller_insert_policy" ON "payroll"."individual_contributions" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "individual_contributions_caller_update_policy" ON "payroll"."individual_contributions" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "individual_contributions_caller_delete_policy" ON "payroll"."individual_contributions" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "payslip_journal_entries_caller_insert_policy" ON "payroll"."payslip_journal_entries" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payslip_journal_entries_caller_update_policy" ON "payroll"."payslip_journal_entries" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payslip_journal_entries_caller_delete_policy" ON "payroll"."payslip_journal_entries" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "lines_caller_insert_policy" ON "payroll"."lines" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "lines_caller_update_policy" ON "payroll"."lines" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "lines_caller_delete_policy" ON "payroll"."lines" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "organization_contributions_caller_insert_policy" ON "payroll"."organization_contributions" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "organization_contributions_caller_update_policy" ON "payroll"."organization_contributions" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "organization_contributions_caller_delete_policy" ON "payroll"."organization_contributions" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "statutory_admin_costs_caller_insert_policy" ON "payroll"."statutory_admin_costs" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_admin_costs_caller_update_policy" ON "payroll"."statutory_admin_costs" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_admin_costs_caller_delete_policy" ON "payroll"."statutory_admin_costs" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "statutory_contributions_caller_insert_policy" ON "payroll"."statutory_contributions" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_contributions_caller_update_policy" ON "payroll"."statutory_contributions" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_contributions_caller_delete_policy" ON "payroll"."statutory_contributions" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "payslips_caller_insert_policy" ON "payroll"."payslips" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payslips_caller_update_policy" ON "payroll"."payslips" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payslips_caller_delete_policy" ON "payroll"."payslips" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "period_journal_entries_caller_insert_policy" ON "ledger"."period_journal_entries" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "period_journal_entries_caller_update_policy" ON "ledger"."period_journal_entries" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "period_journal_entries_caller_delete_policy" ON "ledger"."period_journal_entries" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "periods_caller_insert_policy" ON "ledger"."periods" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "periods_caller_update_policy" ON "ledger"."periods" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "periods_caller_delete_policy" ON "ledger"."periods" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "positions_caller_insert_policy" ON "payroll"."positions" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "positions_caller_update_policy" ON "payroll"."positions" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "positions_caller_delete_policy" ON "payroll"."positions" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "posting_manual_vat_postings_caller_insert_policy" ON "ledger"."posting_manual_vat_postings" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "posting_manual_vat_postings_caller_update_policy" ON "ledger"."posting_manual_vat_postings" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "posting_manual_vat_postings_caller_delete_policy" ON "ledger"."posting_manual_vat_postings" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "postings_caller_insert_policy" ON "ledger"."postings" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "postings_caller_update_policy" ON "ledger"."postings" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "postings_caller_delete_policy" ON "ledger"."postings" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "salary_certificate_attributes_caller_insert_policy" ON "payroll"."salary_certificate_attributes" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "salary_certificate_attributes_caller_update_policy" ON "payroll"."salary_certificate_attributes" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "salary_certificate_attributes_caller_delete_policy" ON "payroll"."salary_certificate_attributes" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "salary_certificates_caller_insert_policy" ON "payroll"."salary_certificates" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "salary_certificates_caller_update_policy" ON "payroll"."salary_certificates" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "salary_certificates_caller_delete_policy" ON "payroll"."salary_certificates" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "statements_caller_insert_policy" ON "banking"."statements" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statements_caller_update_policy" ON "banking"."statements" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statements_caller_delete_policy" ON "banking"."statements" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "statutory_admin_cost_rates_caller_insert_policy" ON "payroll"."statutory_admin_cost_rates" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_admin_cost_rates_caller_update_policy" ON "payroll"."statutory_admin_cost_rates" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_admin_cost_rates_caller_delete_policy" ON "payroll"."statutory_admin_cost_rates" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "system_accounts_caller_insert_policy" ON "ledger"."system_accounts" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "system_accounts_caller_update_policy" ON "ledger"."system_accounts" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "system_accounts_caller_delete_policy" ON "ledger"."system_accounts" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "system_wage_types_caller_insert_policy" ON "payroll"."system_wage_types" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "system_wage_types_caller_update_policy" ON "payroll"."system_wage_types" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "system_wage_types_caller_delete_policy" ON "payroll"."system_wage_types" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "template_contents_caller_insert_policy" ON "core"."template_contents" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "template_contents_caller_update_policy" ON "core"."template_contents" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "template_contents_caller_delete_policy" ON "core"."template_contents" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "vat_methods_caller_insert_policy" ON "core"."vat_methods" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "vat_methods_caller_update_policy" ON "core"."vat_methods" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "vat_methods_caller_delete_policy" ON "core"."vat_methods" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "vat_periods_caller_insert_policy" ON "core"."vat_periods" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "vat_periods_caller_update_policy" ON "core"."vat_periods" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "vat_periods_caller_delete_policy" ON "core"."vat_periods" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "vat_rates_caller_insert_policy" ON "core"."vat_rates" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "vat_rates_caller_update_policy" ON "core"."vat_rates" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "vat_rates_caller_delete_policy" ON "core"."vat_rates" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "vat_settings_caller_insert_policy" ON "core"."vat_settings" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "vat_settings_caller_update_policy" ON "core"."vat_settings" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "vat_settings_caller_delete_policy" ON "core"."vat_settings" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_caller_insert_policy" ON "payroll"."wage_type_contributions" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_caller_update_policy" ON "payroll"."wage_type_contributions" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_caller_delete_policy" ON "payroll"."wage_type_contributions" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_caller_insert_policy" ON "payroll"."wage_type_recurrences" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_caller_update_policy" ON "payroll"."wage_type_recurrences" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_recurrences_caller_delete_policy" ON "payroll"."wage_type_recurrences" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "wage_types_caller_insert_policy" ON "payroll"."wage_types" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_types_caller_update_policy" ON "payroll"."wage_types" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_types_caller_delete_policy" ON "payroll"."wage_types" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "wages_caller_insert_policy" ON "payroll"."wages" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wages_caller_update_policy" ON "payroll"."wages" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wages_caller_delete_policy" ON "payroll"."wages" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
CREATE POLICY "working_schedules_caller_insert_policy" ON "payroll"."working_schedules" AS RESTRICTIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "working_schedules_caller_update_policy" ON "payroll"."working_schedules" AS RESTRICTIVE
FOR UPDATE
  TO "authenticated_user" USING (true)
WITH
  CHECK (
    (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
CREATE POLICY "working_schedules_caller_delete_policy" ON "payroll"."working_schedules" AS RESTRICTIVE FOR DELETE TO "authenticated_user" USING (
  (
    SELECT
      auth.current_caller_can_write ()
  )
);

--> statement-breakpoint
ALTER POLICY "invitations_insert_policy" ON "core"."invitations" TO "authenticated_user"
WITH
  CHECK (
    "core"."invitations"."organization_id" IN (
      SELECT
        m.organization_id
      FROM
        core.memberships m
        JOIN core.organizations o ON o.id = m.organization_id
      WHERE
        m.user_id = auth.current_user_id ()
        AND m.role = 'admin'
        AND core.organization_is_not_deleted (o.deleted_at)
    )
    AND auth.current_caller () = 'user'
  );

--> statement-breakpoint
ALTER POLICY "invitations_delete_policy" ON "core"."invitations" TO "authenticated_user" USING (
  "core"."invitations"."organization_id" IN (
    SELECT
      m.organization_id
    FROM
      core.memberships m
      JOIN core.organizations o ON o.id = m.organization_id
    WHERE
      m.user_id = auth.current_user_id ()
      AND m.role = 'admin'
      AND core.organization_is_not_deleted (o.deleted_at)
  )
  AND auth.current_caller () = 'user'
);

--> statement-breakpoint
ALTER POLICY "memberships_insert_policy" ON "core"."memberships" TO "authenticated_user"
WITH
  CHECK (
    "core"."memberships"."organization_id" IN (
      SELECT
        m.organization_id
      FROM
        core.memberships m
        JOIN core.organizations o ON o.id = m.organization_id
      WHERE
        m.user_id = auth.current_user_id ()
        AND m.role = 'admin'
        AND core.organization_is_not_deleted (o.deleted_at)
    )
    AND auth.current_caller () = 'user'
  );

--> statement-breakpoint
ALTER POLICY "memberships_update_policy" ON "core"."memberships" TO "authenticated_user" USING (
  "core"."memberships"."organization_id" IN (
    SELECT
      m.organization_id
    FROM
      core.memberships m
      JOIN core.organizations o ON o.id = m.organization_id
    WHERE
      m.user_id = auth.current_user_id ()
      AND m.role = 'admin'
      AND core.organization_is_not_deleted (o.deleted_at)
  )
  AND auth.current_caller () = 'user'
);

--> statement-breakpoint
ALTER POLICY "memberships_delete_policy" ON "core"."memberships" TO "authenticated_user" USING (
  "core"."memberships"."organization_id" IN (
    SELECT
      m.organization_id
    FROM
      core.memberships m
      JOIN core.organizations o ON o.id = m.organization_id
    WHERE
      m.user_id = auth.current_user_id ()
      AND m.role = 'admin'
      AND core.organization_is_not_deleted (o.deleted_at)
  )
  AND auth.current_caller () = 'user'
);

--> statement-breakpoint
ALTER POLICY "organizations_update_policy" ON "core"."organizations" TO "authenticated_user" USING (
  core.organization_is_not_deleted ("core"."organizations"."deleted_at")
  AND "core"."organizations"."id" IN (
    SELECT
      organization_id
    FROM
      core.memberships
    WHERE
      user_id = auth.current_user_id ()
      AND role = 'admin'
  )
)
WITH
  CHECK (
    "core"."organizations"."id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
        AND role = 'admin'
    )
    AND (
      SELECT
        auth.current_caller_can_write ()
    )
  );

--> statement-breakpoint
ALTER POLICY "organizations_insert_policy" ON "core"."organizations" TO "authenticated_user"
WITH
  CHECK (
    auth.current_user_id () IS NOT NULL
    AND (
      SELECT
        auth.current_caller_can_write ()
    )
  );
