CREATE SCHEMA "payroll";

--> statement-breakpoint
CREATE TYPE "payroll"."batch_journal_entry_type" AS ENUM('issue');

--> statement-breakpoint
CREATE TYPE "payroll"."batch_status" AS ENUM('draft', 'issued', 'paid');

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
CREATE TYPE "core"."contact_type" AS ENUM('general', 'payroll');

--> statement-breakpoint
CREATE TYPE "payroll"."contribution_admin_payer" AS ENUM('employer');

--> statement-breakpoint
CREATE TYPE "payroll"."contribution_amount_method" AS ENUM('calculated', 'manual');

--> statement-breakpoint
CREATE TYPE "payroll"."contribution_payer" AS ENUM('employee', 'employer', 'employee_and_employer');

--> statement-breakpoint
CREATE TYPE "payroll"."contribution_periodicity" AS ENUM('monthly', 'yearly');

--> statement-breakpoint
CREATE TYPE "core"."document_type_v2" AS ENUM('invoice', 'payslip');

--> statement-breakpoint
CREATE TYPE "payroll"."employment_aggregate_contribution" AS ENUM(
  'social_security',
  'unemployment_insurance',
  'family_allowance',
  'occupational_accident_insurance',
  'non_occupational_accident_insurance',
  'sickness_insurance',
  'supplementary_accident_insurance'
);

--> statement-breakpoint
CREATE TYPE "payroll"."exemption_waiver_type" AS ENUM('retiree', 'small_salary');

--> statement-breakpoint
CREATE TYPE "payroll"."individual_contribution" AS ENUM('occupational_pension');

--> statement-breakpoint
CREATE TYPE "payroll"."legal_sex" AS ENUM('female', 'male');

--> statement-breakpoint
CREATE TYPE "payroll"."organization_contribution" AS ENUM(
  'family_allowance',
  'occupational_accident_insurance',
  'non_occupational_accident_insurance',
  'sickness_insurance',
  'supplementary_accident_insurance'
);

--> statement-breakpoint
CREATE TYPE "payroll"."payslip_admin_contribution_payer" AS ENUM('employer');

--> statement-breakpoint
CREATE TYPE "payroll"."payslip_contribution_payer" AS ENUM('employee', 'employer');

--> statement-breakpoint
CREATE TYPE "payroll"."payslip_journal_entry_type" AS ENUM('payment');

--> statement-breakpoint
CREATE TYPE "payroll"."payslip_status" AS ENUM('draft', 'issued', 'paid');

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
CREATE TYPE "core"."rounding" AS ENUM('unit', 'five_units');

--> statement-breakpoint
CREATE TYPE "payroll"."salary_certificate_box" AS ENUM(
  '1',
  '2.1',
  '2.2',
  '2.3',
  '3',
  '4',
  '5',
  '6',
  '7',
  '9',
  '10.1',
  '10.2',
  '12',
  '13.1.1',
  '13.1.2',
  '13.2.1',
  '13.2.2',
  '13.2.3',
  '13.3'
);

--> statement-breakpoint
CREATE TYPE "payroll"."salary_certificate_marker" AS ENUM(
  'free_transport',
  'canteen_meals',
  'standard_expenses'
);

--> statement-breakpoint
CREATE TYPE "payroll"."salary_certificate_status" AS ENUM('draft', 'issued');

--> statement-breakpoint
CREATE TYPE "payroll"."statutory_admin_cost_contribution" AS ENUM('social_security');

--> statement-breakpoint
CREATE TYPE "payroll"."statutory_contribution" AS ENUM('social_security', 'unemployment_insurance');

--> statement-breakpoint
CREATE TYPE "ledger"."system_account_purpose_v2" AS ENUM(
  'bank_account',
  'debtor',
  'creditor',
  'customer_credit_balance',
  'default_income',
  'default_expense',
  'income_reduction',
  'bad_debts',
  'expense_reduction',
  'vat_tax_due',
  'settlement_account_vat',
  'vat_remuneration_received',
  'regards_tax',
  'tax_pre_material',
  'tax_pre_investment',
  'transitory_tax_account_pre',
  'tax_pre_tax_cuts',
  'tax_pre_tax_correction',
  'payroll_clearing',
  'social_security_due',
  'social_security_expense',
  'family_allowance_due',
  'family_allowance_expense',
  'accident_insurance_due',
  'accident_insurance_expense',
  'sickness_insurance_due',
  'sickness_insurance_expense',
  'occupational_pension_due',
  'occupational_pension_expense',
  'rounding_differences',
  'exchange_rate_losses',
  'exchange_rate_gains',
  'profit_and_loss',
  'opening_balance_sheet',
  'closing_balance_sheet',
  'annual_profit',
  'annual_result',
  'correction',
  'balance_takeover',
  'capital',
  'capital_contributions',
  'private_account'
);

--> statement-breakpoint
CREATE TYPE "payroll"."system_wage_type_purpose" AS ENUM(
  'social_security_contribution',
  'unemployment_insurance_contribution',
  'accident_insurance_contribution',
  'sickness_insurance_contribution',
  'occupational_pension_contribution'
);

--> statement-breakpoint
CREATE TYPE "payroll"."wage_recurrence" AS ENUM('recurring', 'one_time');

--> statement-breakpoint
CREATE TYPE "payroll"."wage_type_contribution" AS ENUM(
  'social_security',
  'accident_insurance',
  'sickness_insurance'
);

--> statement-breakpoint
CREATE TYPE "payroll"."wage_type_kind" AS ENUM('earning', 'deduction');

--> statement-breakpoint
CREATE TYPE "payroll"."working_time" AS ENUM('steady', 'unsteady');

--> statement-breakpoint
CREATE TABLE "payroll"."batch_exchange_rates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "batch_id" uuid NOT NULL,
  "currency" varchar(20) NOT NULL,
  "exchange_rate" numeric(20, 10) DEFAULT '1' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "batch_exchange_rates_exchange_rate_positive" CHECK ("exchange_rate" > 0)
);

--> statement-breakpoint
ALTER TABLE "payroll"."batch_exchange_rates" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."batch_journal_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "batch_id" uuid NOT NULL,
  "journal_entry_id" uuid NOT NULL,
  "type" "payroll"."batch_journal_entry_type" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."batch_journal_entries" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."batches" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "start_on" date NOT NULL,
  "end_on" date NOT NULL,
  "status" "payroll"."batch_status" DEFAULT 'draft'::"payroll"."batch_status" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "batches_calendar_month" CHECK (
    "start_on" = date_trunc('month', "start_on")::date
    AND "end_on" = (
      date_trunc('month', "start_on") + interval '1 month - 1 day'
    )::date
  )
);

--> statement-breakpoint
ALTER TABLE "payroll"."batches" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."bank_relations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employee_id" uuid NOT NULL,
  "name" text NOT NULL,
  "iban" text NOT NULL,
  "account_holder" text,
  "disabled_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "bank_relations_iban_format" CHECK ("iban" ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  CONSTRAINT "bank_relations_account_holder_not_blank" CHECK (btrim("account_holder") <> '')
);

--> statement-breakpoint
ALTER TABLE "payroll"."bank_relations" ENABLE ROW LEVEL SECURITY;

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
  "civil_status_on" date,
  "residence_category" "payroll"."residence_category",
  "withholding_tax_code" text,
  "care_of" text,
  "address" text,
  "postal_code" text NOT NULL,
  "city" text NOT NULL,
  "country" varchar(2) NOT NULL,
  "language" varchar(2),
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
  CONSTRAINT "employees_withholding_tax_code_not_blank" CHECK (btrim("withholding_tax_code") <> ''),
  CONSTRAINT "employees_residence_category_unless_swiss" CHECK (
    ("nationality" = 'CH') = ("residence_category" IS NULL)
  ),
  CONSTRAINT "employees_civil_status_on_unless_single_or_unknown" CHECK (
    ("civil_status" IN ('single', 'unknown')) = ("civil_status_on" IS NULL)
  ),
  CONSTRAINT "employees_civil_status_on_after_born_on" CHECK ("civil_status_on" >= "born_on"),
  CONSTRAINT "employees_language" CHECK ("language" IN ('de', 'fr', 'it', 'en'))
);

--> statement-breakpoint
ALTER TABLE "payroll"."employees" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."employment_aggregates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employment_id" uuid NOT NULL,
  "year" integer NOT NULL,
  "after_retirement" boolean NOT NULL,
  "contribution" "payroll"."employment_aggregate_contribution" NOT NULL,
  "code" text,
  "base" numeric(78, 0) DEFAULT '0' NOT NULL,
  "amount" numeric(78, 0) DEFAULT '0' NOT NULL,
  CONSTRAINT "employment_aggregates_employment_year_contribution_uq" UNIQUE NULLS NOT DISTINCT (
    "employment_id",
    "year",
    "after_retirement",
    "contribution",
    "code"
  )
);

--> statement-breakpoint
ALTER TABLE "payroll"."employment_aggregates" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."employment_contributions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employment_id" uuid NOT NULL,
  "contribution" "payroll"."organization_contribution" NOT NULL,
  "code" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "employment_contributions_unique" UNIQUE NULLS NOT DISTINCT ("employment_id", "contribution", "code")
);

--> statement-breakpoint
ALTER TABLE "payroll"."employment_contributions" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."employments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employee_id" uuid NOT NULL,
  "start_on" date NOT NULL,
  "end_on" date,
  "statutory_contributions_exempt" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "employments_end_after_start" CHECK ("end_on" >= "start_on")
);

--> statement-breakpoint
ALTER TABLE "payroll"."employments" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."exemption_waivers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employment_id" uuid NOT NULL,
  "type" "payroll"."exemption_waiver_type" NOT NULL,
  "start_year" integer NOT NULL,
  "end_year" integer,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "exemption_waivers_end_after_start" CHECK ("end_year" >= "start_year")
);

--> statement-breakpoint
ALTER TABLE "payroll"."exemption_waivers" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."individual_contribution_amounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employment_id" uuid NOT NULL,
  "contribution" "payroll"."individual_contribution" NOT NULL,
  "code" text,
  "start_on" date NOT NULL,
  "end_on" date,
  "payer" "payroll"."contribution_payer" NOT NULL,
  "amount" numeric(78, 0) NOT NULL,
  "periodicity" "payroll"."contribution_periodicity" NOT NULL,
  "currency" varchar(20) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "individual_contribution_amounts_end_after_start" CHECK ("end_on" >= "start_on"),
  CONSTRAINT "individual_contribution_amounts_amount_non_negative" CHECK ("amount" >= 0)
);

--> statement-breakpoint
ALTER TABLE "payroll"."individual_contribution_amounts" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "core"."contacts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "type" "core"."contact_type" NOT NULL,
  "last_name" text NOT NULL,
  "first_name" text,
  "company_name" text,
  "language" varchar(2),
  "email" text,
  "phone" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "contacts_last_name_not_blank" CHECK (btrim("last_name") <> '')
);

--> statement-breakpoint
ALTER TABLE "core"."contacts" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."organization_contribution_rates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "contribution" "payroll"."organization_contribution" NOT NULL,
  "code" text,
  "legal_sex" "payroll"."legal_sex",
  "start_on" date NOT NULL,
  "end_on" date,
  "payer" "payroll"."contribution_payer" NOT NULL,
  "rate" numeric(6, 4) NOT NULL,
  "annual_min_salary" numeric(78, 0),
  "annual_max_salary" numeric(78, 0),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "organization_contribution_rates_end_after_start" CHECK ("end_on" >= "start_on"),
  CONSTRAINT "organization_contribution_rates_rate_non_negative" CHECK ("rate" >= 0),
  CONSTRAINT "organization_contribution_rates_annual_min_salary_non_negative" CHECK ("annual_min_salary" >= 0),
  CONSTRAINT "organization_contribution_rates_annual_max_salary_above_min" CHECK (
    "annual_max_salary" > COALESCE("annual_min_salary", 0)
  )
);

--> statement-breakpoint
ALTER TABLE "payroll"."organization_contribution_rates" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "core"."payroll_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "rounding" "core"."rounding" DEFAULT 'five_units'::"core"."rounding" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "core"."payroll_settings" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."payslip_aggregates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "payslip_id" uuid NOT NULL UNIQUE,
  "gross_amount" numeric(78, 0) DEFAULT '0' NOT NULL,
  "to_pay_amount" numeric(78, 0) DEFAULT '0' NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."payslip_aggregates" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."individual_contributions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "payslip_id" uuid NOT NULL,
  "individual_contribution_amount_id" uuid NOT NULL,
  "payer" "payroll"."payslip_contribution_payer" NOT NULL,
  "amount_method" "payroll"."contribution_amount_method" NOT NULL,
  "amount" numeric(78, 0) DEFAULT '0' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."individual_contributions" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."payslip_journal_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "payslip_id" uuid NOT NULL,
  "journal_entry_id" uuid NOT NULL,
  "type" "payroll"."payslip_journal_entry_type" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."payslip_journal_entries" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."lines" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "payslip_id" uuid NOT NULL,
  "wage_type_id" uuid NOT NULL,
  "quantity" numeric(10, 3) NOT NULL,
  "unit_price" numeric(78, 0) NOT NULL,
  "amount" numeric(78, 0) DEFAULT '0' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."lines" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."organization_contributions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "payslip_id" uuid NOT NULL,
  "organization_contribution_rate_id" uuid NOT NULL,
  "payer" "payroll"."payslip_contribution_payer" NOT NULL,
  "base" numeric(78, 0) NOT NULL,
  "amount" numeric(78, 0) DEFAULT '0' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."organization_contributions" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."statutory_admin_costs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "payslip_id" uuid NOT NULL,
  "statutory_admin_cost_rate_id" uuid NOT NULL,
  "payer" "payroll"."payslip_admin_contribution_payer" NOT NULL,
  "base" numeric(78, 0) NOT NULL,
  "amount" numeric(78, 0) DEFAULT '0' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_admin_costs" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."statutory_contributions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "payslip_id" uuid NOT NULL,
  "statutory_contribution_rate_id" uuid NOT NULL,
  "payer" "payroll"."payslip_contribution_payer" NOT NULL,
  "base" numeric(78, 0) NOT NULL,
  "amount" numeric(78, 0) DEFAULT '0' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_contributions" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."payslips" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "batch_id" uuid NOT NULL,
  "employment_id" uuid NOT NULL,
  "position_id" uuid NOT NULL,
  "bank_relation_id" uuid,
  "start_on" date NOT NULL,
  "end_on" date NOT NULL,
  "status" "payroll"."payslip_status" DEFAULT 'draft'::"payroll"."payslip_status" NOT NULL,
  "currency" varchar(20) NOT NULL,
  "exchange_rate" numeric(20, 10) DEFAULT '1' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "payslips_end_after_start" CHECK ("end_on" >= "start_on")
);

--> statement-breakpoint
ALTER TABLE "payroll"."payslips" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."positions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employment_id" uuid NOT NULL,
  "start_on" date NOT NULL,
  "end_on" date,
  "working_time" "payroll"."working_time" NOT NULL,
  "working_schedule_id" uuid NOT NULL,
  "activity_rate" numeric(5, 2),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "positions_end_after_start" CHECK ("end_on" >= "start_on"),
  CONSTRAINT "positions_activity_rate_if_steady" CHECK (
    ("working_time" = 'steady') = ("activity_rate" IS NOT NULL)
  ),
  CONSTRAINT "positions_activity_rate_positive" CHECK ("activity_rate" > 0)
);

--> statement-breakpoint
ALTER TABLE "payroll"."positions" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."salary_certificate_attributes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "salary_certificate_id" uuid NOT NULL,
  "markers" "payroll"."salary_certificate_marker" [] DEFAULT ARRAY[]::"payroll"."salary_certificate_marker" [] NOT NULL,
  "other_benefits" text,
  "remarks" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."salary_certificate_attributes" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."salary_certificates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employee_id" uuid NOT NULL,
  "year" integer NOT NULL,
  "status" "payroll"."salary_certificate_status" DEFAULT 'draft'::"payroll"."salary_certificate_status" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."salary_certificates" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."statutory_admin_cost_rates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "contribution" "payroll"."statutory_admin_cost_contribution" NOT NULL,
  "start_on" date NOT NULL,
  "end_on" date,
  "payer" "payroll"."contribution_admin_payer" NOT NULL,
  "rate" numeric(6, 4) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "statutory_admin_cost_rates_end_after_start" CHECK ("end_on" >= "start_on"),
  CONSTRAINT "statutory_admin_cost_rates_rate_non_negative" CHECK ("rate" >= 0)
);

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_admin_cost_rates" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."statutory_ages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "legal_sex" "payroll"."legal_sex" NOT NULL,
  "start_on" date NOT NULL,
  "end_on" date,
  "contribution_start_age_months" integer NOT NULL,
  "retirement_age_months" integer NOT NULL,
  CONSTRAINT "statutory_ages_end_after_start" CHECK ("end_on" >= "start_on"),
  CONSTRAINT "statutory_ages_contribution_start_below_retirement" CHECK (
    "contribution_start_age_months" >= 0
    AND "contribution_start_age_months" < "retirement_age_months"
  )
);

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_ages" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."statutory_contribution_rates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "contribution" "payroll"."statutory_contribution" NOT NULL,
  "start_on" date NOT NULL,
  "end_on" date,
  "payer" "payroll"."contribution_payer" NOT NULL,
  "rate" numeric(6, 4) NOT NULL,
  "annual_max_salary" numeric(78, 0),
  "retiree_annual_exemption" numeric(78, 0),
  "small_salary_annual_limit" numeric(78, 0),
  "currency" varchar(20) NOT NULL,
  CONSTRAINT "statutory_contribution_rates_end_after_start" CHECK ("end_on" >= "start_on"),
  CONSTRAINT "statutory_contribution_rates_rate_non_negative" CHECK ("rate" >= 0),
  CONSTRAINT "statutory_contribution_rates_annual_max_salary_positive" CHECK ("annual_max_salary" > 0),
  CONSTRAINT "statutory_contribution_rates_retiree_annual_exemption_positive" CHECK ("retiree_annual_exemption" > 0),
  CONSTRAINT "statutory_contribution_rates_small_salary_annual_limit_positive" CHECK ("small_salary_annual_limit" > 0)
);

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_contribution_rates" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."system_wage_types" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "wage_type_id" uuid NOT NULL,
  "purpose" "payroll"."system_wage_type_purpose" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."system_wage_types" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."wage_type_contributions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "wage_type_id" uuid NOT NULL,
  "contribution" "payroll"."wage_type_contribution" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."wage_type_contributions" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "templates"."wage_type_contributions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "wage_type_id" uuid NOT NULL,
  "contribution" "payroll"."wage_type_contribution" NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "templates"."wage_type_contributions" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "templates"."wage_type_ledger_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "wage_type_id" uuid NOT NULL,
  "ledger_account_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "templates"."wage_type_ledger_accounts" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."wage_types" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "name" text,
  "code" text NOT NULL,
  "kind" "payroll"."wage_type_kind" NOT NULL,
  "in_gross_salary" boolean DEFAULT false NOT NULL,
  "salary_certificate_box" "payroll"."salary_certificate_box",
  "account_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "payroll"."wage_types" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "templates"."wage_types" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "code" text NOT NULL,
  "kind" "payroll"."wage_type_kind" NOT NULL,
  "in_gross_salary" boolean DEFAULT false NOT NULL,
  "salary_certificate_box" "payroll"."salary_certificate_box",
  "purpose" "payroll"."system_wage_type_purpose",
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL
);

--> statement-breakpoint
ALTER TABLE "templates"."wage_types" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."wages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "employment_id" uuid NOT NULL,
  "wage_type_id" uuid NOT NULL,
  "start_on" date NOT NULL,
  "end_on" date,
  "recurrence" "payroll"."wage_recurrence" NOT NULL,
  "quantity" numeric(10, 3) NOT NULL,
  "unit_price" numeric(78, 0) NOT NULL,
  "currency" varchar(20) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "wages_end_after_start" CHECK ("end_on" >= "start_on"),
  CONSTRAINT "wages_one_time_single_day" CHECK (
    "recurrence" != 'one_time'
    OR (
      "end_on" IS NOT NULL
      AND "end_on" = "start_on"
    )
  ),
  CONSTRAINT "wages_quantity_non_negative" CHECK ("quantity" >= 0),
  CONSTRAINT "wages_unit_price_non_negative" CHECK ("unit_price" >= 0)
);

--> statement-breakpoint
ALTER TABLE "payroll"."wages" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE TABLE "payroll"."working_schedules" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "organization_id" uuid NOT NULL,
  "weekly_hours" numeric(5, 2) NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  CONSTRAINT "working_schedules_weekly_hours_positive" CHECK ("weekly_hours" > 0),
  CONSTRAINT "working_schedules_weekly_hours_max" CHECK ("weekly_hours" <= 168)
);

--> statement-breakpoint
ALTER TABLE "payroll"."working_schedules" ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
ALTER TABLE "core"."document_templates"
ALTER COLUMN "type"
SET DATA TYPE "core"."document_type_v2" USING "type"::text::"core"."document_type_v2";

--> statement-breakpoint
ALTER TABLE "templates"."ledger_accounts"
ALTER COLUMN "purpose"
SET DATA TYPE "ledger"."system_account_purpose_v2" USING "purpose"::text::"ledger"."system_account_purpose_v2";

--> statement-breakpoint
ALTER TABLE "ledger"."system_accounts"
ALTER COLUMN "purpose"
SET DATA TYPE "ledger"."system_account_purpose_v2" USING "purpose"::text::"ledger"."system_account_purpose_v2";

--> statement-breakpoint
CREATE UNIQUE INDEX "batch_exchange_rates_batch_currency_uidx" ON "payroll"."batch_exchange_rates" ("batch_id", "currency");

--> statement-breakpoint
CREATE UNIQUE INDEX "batch_journal_entries_batch_type_uidx" ON "payroll"."batch_journal_entries" ("batch_id", "type");

--> statement-breakpoint
CREATE INDEX "batch_journal_entries_journal_entry_idx" ON "payroll"."batch_journal_entries" ("journal_entry_id");

--> statement-breakpoint
CREATE INDEX "batches_organization_idx" ON "payroll"."batches" ("organization_id");

--> statement-breakpoint
CREATE INDEX "bank_relations_employee_idx" ON "payroll"."bank_relations" ("employee_id");

--> statement-breakpoint
CREATE UNIQUE INDEX "bank_relations_employee_active_uidx" ON "payroll"."bank_relations" ("employee_id")
WHERE
  "disabled_at" IS NULL;

--> statement-breakpoint
CREATE UNIQUE INDEX "employees_organization_number_uidx" ON "payroll"."employees" ("organization_id", "number");

--> statement-breakpoint
CREATE UNIQUE INDEX "employees_organization_social_insurance_number_uidx" ON "payroll"."employees" ("organization_id", "social_insurance_number");

--> statement-breakpoint
CREATE INDEX "employment_aggregates_org_year_idx" ON "payroll"."employment_aggregates" ("organization_id", "year");

--> statement-breakpoint
CREATE INDEX "employments_employee_idx" ON "payroll"."employments" ("employee_id");

--> statement-breakpoint
CREATE INDEX "individual_contribution_amounts_employment_idx" ON "payroll"."individual_contribution_amounts" ("employment_id");

--> statement-breakpoint
CREATE UNIQUE INDEX "payroll_settings_org_uidx" ON "core"."payroll_settings" ("organization_id");

--> statement-breakpoint
CREATE INDEX "individual_contributions_payslip_idx" ON "payroll"."individual_contributions" ("payslip_id");

--> statement-breakpoint
CREATE UNIQUE INDEX "payslip_journal_entries_payslip_type_uidx" ON "payroll"."payslip_journal_entries" ("payslip_id", "type");

--> statement-breakpoint
CREATE INDEX "payslip_journal_entries_journal_entry_idx" ON "payroll"."payslip_journal_entries" ("journal_entry_id");

--> statement-breakpoint
CREATE INDEX "lines_payslip_idx" ON "payroll"."lines" ("payslip_id");

--> statement-breakpoint
CREATE INDEX "organization_contributions_payslip_idx" ON "payroll"."organization_contributions" ("payslip_id");

--> statement-breakpoint
CREATE INDEX "statutory_admin_costs_payslip_idx" ON "payroll"."statutory_admin_costs" ("payslip_id");

--> statement-breakpoint
CREATE INDEX "statutory_contributions_payslip_idx" ON "payroll"."statutory_contributions" ("payslip_id");

--> statement-breakpoint
CREATE INDEX "payslips_batch_idx" ON "payroll"."payslips" ("batch_id");

--> statement-breakpoint
CREATE INDEX "payslips_employment_idx" ON "payroll"."payslips" ("employment_id");

--> statement-breakpoint
CREATE INDEX "payslips_position_idx" ON "payroll"."payslips" ("position_id");

--> statement-breakpoint
CREATE INDEX "positions_employment_idx" ON "payroll"."positions" ("employment_id");

--> statement-breakpoint
CREATE INDEX "positions_working_schedule_idx" ON "payroll"."positions" ("working_schedule_id");

--> statement-breakpoint
CREATE UNIQUE INDEX "salary_certificate_attributes_salary_certificate_uidx" ON "payroll"."salary_certificate_attributes" ("salary_certificate_id");

--> statement-breakpoint
CREATE UNIQUE INDEX "salary_certificates_employee_year_uidx" ON "payroll"."salary_certificates" ("employee_id", "year");

--> statement-breakpoint
CREATE UNIQUE INDEX "system_wage_types_org_purpose_uidx" ON "payroll"."system_wage_types" ("organization_id", "purpose");

--> statement-breakpoint
CREATE UNIQUE INDEX "system_wage_types_org_wage_type_uidx" ON "payroll"."system_wage_types" ("organization_id", "wage_type_id");

--> statement-breakpoint
CREATE UNIQUE INDEX "wage_type_contributions_wage_type_contribution_uidx" ON "payroll"."wage_type_contributions" ("wage_type_id", "contribution");

--> statement-breakpoint
CREATE UNIQUE INDEX "wage_type_contributions_templates_wage_type_contribution_uidx" ON "templates"."wage_type_contributions" ("wage_type_id", "contribution");

--> statement-breakpoint
CREATE UNIQUE INDEX "wage_type_ledger_accounts_templates_wage_type_ledger_account_uidx" ON "templates"."wage_type_ledger_accounts" ("wage_type_id", "ledger_account_id");

--> statement-breakpoint
CREATE UNIQUE INDEX "wage_types_organization_code_uidx" ON "payroll"."wage_types" ("organization_id", "code");

--> statement-breakpoint
CREATE UNIQUE INDEX "wage_types_templates_code_uidx" ON "templates"."wage_types" ("code");

--> statement-breakpoint
CREATE UNIQUE INDEX "wage_types_templates_purpose_uidx" ON "templates"."wage_types" ("purpose")
WHERE
  "purpose" IS NOT NULL;

--> statement-breakpoint
CREATE INDEX "wages_employment_idx" ON "payroll"."wages" ("employment_id");

--> statement-breakpoint
CREATE INDEX "working_schedules_organization_idx" ON "payroll"."working_schedules" ("organization_id");

--> statement-breakpoint
ALTER TABLE "payroll"."batch_exchange_rates"
ADD CONSTRAINT "batch_exchange_rates_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."batch_exchange_rates"
ADD CONSTRAINT "batch_exchange_rates_batch_id_batches_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "payroll"."batches" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."batch_exchange_rates"
ADD CONSTRAINT "batch_exchange_rates_currency_currencies_code_fkey" FOREIGN KEY ("currency") REFERENCES "core"."currencies" ("code");

--> statement-breakpoint
ALTER TABLE "payroll"."batch_journal_entries"
ADD CONSTRAINT "batch_journal_entries_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."batch_journal_entries"
ADD CONSTRAINT "batch_journal_entries_batch_id_batches_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "payroll"."batches" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."batch_journal_entries"
ADD CONSTRAINT "batch_journal_entries_journal_entry_id_journal_entries_id_fkey" FOREIGN KEY ("journal_entry_id") REFERENCES "ledger"."journal_entries" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."batches"
ADD CONSTRAINT "batches_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."bank_relations"
ADD CONSTRAINT "bank_relations_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."bank_relations"
ADD CONSTRAINT "bank_relations_employee_id_employees_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "payroll"."employees" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employees"
ADD CONSTRAINT "employees_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employment_aggregates"
ADD CONSTRAINT "employment_aggregates_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employment_aggregates"
ADD CONSTRAINT "employment_aggregates_employment_id_employments_id_fkey" FOREIGN KEY ("employment_id") REFERENCES "payroll"."employments" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employment_contributions"
ADD CONSTRAINT "employment_contributions_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employment_contributions"
ADD CONSTRAINT "employment_contributions_employment_id_employments_id_fkey" FOREIGN KEY ("employment_id") REFERENCES "payroll"."employments" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employments"
ADD CONSTRAINT "employments_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."employments"
ADD CONSTRAINT "employments_employee_id_employees_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "payroll"."employees" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."exemption_waivers"
ADD CONSTRAINT "exemption_waivers_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."exemption_waivers"
ADD CONSTRAINT "exemption_waivers_employment_id_employments_id_fkey" FOREIGN KEY ("employment_id") REFERENCES "payroll"."employments" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."individual_contribution_amounts"
ADD CONSTRAINT "individual_contribution_amounts_TvmFMYNYXVzB_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."individual_contribution_amounts"
ADD CONSTRAINT "individual_contribution_amounts_ar8byUMw7VYh_fkey" FOREIGN KEY ("employment_id") REFERENCES "payroll"."employments" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."individual_contribution_amounts"
ADD CONSTRAINT "individual_contribution_amounts_currency_currencies_code_fkey" FOREIGN KEY ("currency") REFERENCES "core"."currencies" ("code");

--> statement-breakpoint
ALTER TABLE "core"."contacts"
ADD CONSTRAINT "contacts_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."organization_contribution_rates"
ADD CONSTRAINT "organization_contribution_rates_GDLhZDgilB8D_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "core"."payroll_settings"
ADD CONSTRAINT "payroll_settings_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."payslip_aggregates"
ADD CONSTRAINT "payslip_aggregates_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."payslip_aggregates"
ADD CONSTRAINT "payslip_aggregates_payslip_id_payslips_id_fkey" FOREIGN KEY ("payslip_id") REFERENCES "payroll"."payslips" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."individual_contributions"
ADD CONSTRAINT "individual_contributions_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."individual_contributions"
ADD CONSTRAINT "individual_contributions_payslip_id_payslips_id_fkey" FOREIGN KEY ("payslip_id") REFERENCES "payroll"."payslips" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."individual_contributions"
ADD CONSTRAINT "individual_contributions_pR2dskM3DQdW_fkey" FOREIGN KEY ("individual_contribution_amount_id") REFERENCES "payroll"."individual_contribution_amounts" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."payslip_journal_entries"
ADD CONSTRAINT "payslip_journal_entries_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."payslip_journal_entries"
ADD CONSTRAINT "payslip_journal_entries_payslip_id_payslips_id_fkey" FOREIGN KEY ("payslip_id") REFERENCES "payroll"."payslips" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."payslip_journal_entries"
ADD CONSTRAINT "payslip_journal_entries_2noWbWHsFyuh_fkey" FOREIGN KEY ("journal_entry_id") REFERENCES "ledger"."journal_entries" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."lines"
ADD CONSTRAINT "lines_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."lines"
ADD CONSTRAINT "lines_payslip_id_payslips_id_fkey" FOREIGN KEY ("payslip_id") REFERENCES "payroll"."payslips" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."lines"
ADD CONSTRAINT "lines_wage_type_id_wage_types_id_fkey" FOREIGN KEY ("wage_type_id") REFERENCES "payroll"."wage_types" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."organization_contributions"
ADD CONSTRAINT "organization_contributions_6QjWQBgH3EXq_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."organization_contributions"
ADD CONSTRAINT "organization_contributions_payslip_id_payslips_id_fkey" FOREIGN KEY ("payslip_id") REFERENCES "payroll"."payslips" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."organization_contributions"
ADD CONSTRAINT "organization_contributions_mSJ8457je07C_fkey" FOREIGN KEY ("organization_contribution_rate_id") REFERENCES "payroll"."organization_contribution_rates" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_admin_costs"
ADD CONSTRAINT "statutory_admin_costs_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_admin_costs"
ADD CONSTRAINT "statutory_admin_costs_payslip_id_payslips_id_fkey" FOREIGN KEY ("payslip_id") REFERENCES "payroll"."payslips" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_admin_costs"
ADD CONSTRAINT "statutory_admin_costs_Fz5JMOBb0OKp_fkey" FOREIGN KEY ("statutory_admin_cost_rate_id") REFERENCES "payroll"."statutory_admin_cost_rates" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_contributions"
ADD CONSTRAINT "statutory_contributions_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_contributions"
ADD CONSTRAINT "statutory_contributions_payslip_id_payslips_id_fkey" FOREIGN KEY ("payslip_id") REFERENCES "payroll"."payslips" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_contributions"
ADD CONSTRAINT "statutory_contributions_4nPoOk94iSuS_fkey" FOREIGN KEY ("statutory_contribution_rate_id") REFERENCES "payroll"."statutory_contribution_rates" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."payslips"
ADD CONSTRAINT "payslips_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."payslips"
ADD CONSTRAINT "payslips_batch_id_batches_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "payroll"."batches" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."payslips"
ADD CONSTRAINT "payslips_employment_id_employments_id_fkey" FOREIGN KEY ("employment_id") REFERENCES "payroll"."employments" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."payslips"
ADD CONSTRAINT "payslips_position_id_positions_id_fkey" FOREIGN KEY ("position_id") REFERENCES "payroll"."positions" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."payslips"
ADD CONSTRAINT "payslips_bank_relation_id_bank_relations_id_fkey" FOREIGN KEY ("bank_relation_id") REFERENCES "payroll"."bank_relations" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."payslips"
ADD CONSTRAINT "payslips_currency_currencies_code_fkey" FOREIGN KEY ("currency") REFERENCES "core"."currencies" ("code");

--> statement-breakpoint
ALTER TABLE "payroll"."positions"
ADD CONSTRAINT "positions_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."positions"
ADD CONSTRAINT "positions_employment_id_employments_id_fkey" FOREIGN KEY ("employment_id") REFERENCES "payroll"."employments" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."positions"
ADD CONSTRAINT "positions_working_schedule_id_working_schedules_id_fkey" FOREIGN KEY ("working_schedule_id") REFERENCES "payroll"."working_schedules" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."salary_certificate_attributes"
ADD CONSTRAINT "salary_certificate_attributes_MbGQT7xyg6aB_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."salary_certificate_attributes"
ADD CONSTRAINT "salary_certificate_attributes_SgKWWI25RJ0D_fkey" FOREIGN KEY ("salary_certificate_id") REFERENCES "payroll"."salary_certificates" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."salary_certificates"
ADD CONSTRAINT "salary_certificates_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."salary_certificates"
ADD CONSTRAINT "salary_certificates_employee_id_employees_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "payroll"."employees" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_admin_cost_rates"
ADD CONSTRAINT "statutory_admin_cost_rates_8UwTjjJfjWxY_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."statutory_contribution_rates"
ADD CONSTRAINT "statutory_contribution_rates_currency_currencies_code_fkey" FOREIGN KEY ("currency") REFERENCES "core"."currencies" ("code");

--> statement-breakpoint
ALTER TABLE "payroll"."system_wage_types"
ADD CONSTRAINT "system_wage_types_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."system_wage_types"
ADD CONSTRAINT "system_wage_types_wage_type_id_wage_types_id_fkey" FOREIGN KEY ("wage_type_id") REFERENCES "payroll"."wage_types" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."wage_type_contributions"
ADD CONSTRAINT "wage_type_contributions_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."wage_type_contributions"
ADD CONSTRAINT "wage_type_contributions_wage_type_id_wage_types_id_fkey" FOREIGN KEY ("wage_type_id") REFERENCES "payroll"."wage_types" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "templates"."wage_type_contributions"
ADD CONSTRAINT "wage_type_contributions_wage_type_id_wage_types_id_fkey" FOREIGN KEY ("wage_type_id") REFERENCES "templates"."wage_types" ("id");

--> statement-breakpoint
ALTER TABLE "templates"."wage_type_ledger_accounts"
ADD CONSTRAINT "wage_type_ledger_accounts_wage_type_id_wage_types_id_fkey" FOREIGN KEY ("wage_type_id") REFERENCES "templates"."wage_types" ("id");

--> statement-breakpoint
ALTER TABLE "templates"."wage_type_ledger_accounts"
ADD CONSTRAINT "wage_type_ledger_accounts_DMreWDWYHBP9_fkey" FOREIGN KEY ("ledger_account_id") REFERENCES "templates"."ledger_accounts" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."wage_types"
ADD CONSTRAINT "wage_types_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."wage_types"
ADD CONSTRAINT "wage_types_account_id_accounts_id_fkey" FOREIGN KEY ("account_id") REFERENCES "ledger"."accounts" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."wages"
ADD CONSTRAINT "wages_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."wages"
ADD CONSTRAINT "wages_employment_id_employments_id_fkey" FOREIGN KEY ("employment_id") REFERENCES "payroll"."employments" ("id") ON DELETE CASCADE;

--> statement-breakpoint
ALTER TABLE "payroll"."wages"
ADD CONSTRAINT "wages_wage_type_id_wage_types_id_fkey" FOREIGN KEY ("wage_type_id") REFERENCES "payroll"."wage_types" ("id");

--> statement-breakpoint
ALTER TABLE "payroll"."wages"
ADD CONSTRAINT "wages_currency_currencies_code_fkey" FOREIGN KEY ("currency") REFERENCES "core"."currencies" ("code");

--> statement-breakpoint
ALTER TABLE "payroll"."working_schedules"
ADD CONSTRAINT "working_schedules_organization_id_organizations_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core"."organizations" ("id") ON DELETE CASCADE;

--> statement-breakpoint
CREATE VIEW "payroll"."employee_ages"
WITH
  (security_barrier = true) AS (
    select
      "payroll"."employees"."id" as "employee_id",
      "payroll"."employees"."organization_id",
      min(
        case
          when "payroll"."statutory_ages"."start_on" <= (
            "payroll"."employees"."born_on" + make_interval(
              months => "payroll"."statutory_ages"."contribution_start_age_months" / 12 * 12
            )
          )::date
          and (
            "payroll"."statutory_ages"."end_on" is null
            or (
              "payroll"."employees"."born_on" + make_interval(
                months => "payroll"."statutory_ages"."contribution_start_age_months" / 12 * 12
              )
            )::date <= "payroll"."statutory_ages"."end_on"
          ) then (
            date_trunc(
              'year',
              (
                "payroll"."employees"."born_on" + make_interval(
                  months => "payroll"."statutory_ages"."contribution_start_age_months"
                )
              )::date
            ) + interval '1 year'
          )::date
        end
      ) as "contributions_start_on",
      min(
        case
          when "payroll"."statutory_ages"."start_on" <= (
            "payroll"."employees"."born_on" + make_interval(
              months => "payroll"."statutory_ages"."retirement_age_months" / 12 * 12
            )
          )::date
          and (
            "payroll"."statutory_ages"."end_on" is null
            or (
              "payroll"."employees"."born_on" + make_interval(
                months => "payroll"."statutory_ages"."retirement_age_months" / 12 * 12
              )
            )::date <= "payroll"."statutory_ages"."end_on"
          ) then (
            "payroll"."employees"."born_on" + make_interval(
              months => "payroll"."statutory_ages"."retirement_age_months"
            )
          )::date
        end
      ) as "retires_on"
    from
      "payroll"."employees"
      left join "payroll"."statutory_ages" on "payroll"."statutory_ages"."legal_sex" = "payroll"."employees"."legal_sex"
    where
      (
        (
          "payroll"."employees"."organization_id" IN (
            SELECT
              organization_id
            FROM
              core.memberships
            WHERE
              user_id = auth.current_user_id ()
          )
        )
        and (
          subscription.organization_subscription_is_valid ("payroll"."employees"."organization_id")
        )
      )
    group by
      "payroll"."employees"."id"
  );

--> statement-breakpoint
CREATE VIEW "payroll"."payslip_contributions"
WITH
  (security_barrier = true) AS (
    (
      (
        (
          select
            ('statutory')::text as "type",
            "payroll"."statutory_contributions"."id",
            "payroll"."statutory_contributions"."organization_id",
            "payroll"."statutory_contributions"."payslip_id",
            (
              "payroll"."statutory_contribution_rates"."contribution"
            )::text as "contribution",
            ("payroll"."statutory_contributions"."payer")::text as "payer",
            (NULL)::text as "amount_method",
            "payroll"."statutory_contribution_rates"."rate" as "rate",
            "payroll"."statutory_contributions"."base" as "base",
            "payroll"."statutory_contributions"."amount",
            "payroll"."statutory_contributions"."created_at",
            "payroll"."statutory_contributions"."updated_at",
            "payroll"."statutory_contributions"."version"
          from
            "payroll"."statutory_contributions"
            inner join "payroll"."statutory_contribution_rates" on "payroll"."statutory_contribution_rates"."id" = "payroll"."statutory_contributions"."statutory_contribution_rate_id"
          where
            (
              (
                "payroll"."statutory_contributions"."organization_id" IN (
                  SELECT
                    organization_id
                  FROM
                    core.memberships
                  WHERE
                    user_id = auth.current_user_id ()
                )
              )
              and (
                subscription.organization_subscription_is_valid (
                  "payroll"."statutory_contributions"."organization_id"
                )
              )
            )
        )
        union all
        (
          select
            ('organization')::text as "type",
            "payroll"."organization_contributions"."id",
            "payroll"."organization_contributions"."organization_id",
            "payroll"."organization_contributions"."payslip_id",
            (
              "payroll"."organization_contribution_rates"."contribution"
            )::text as "contribution",
            ("payroll"."organization_contributions"."payer")::text as "payer",
            (NULL)::text as "amount_method",
            "payroll"."organization_contribution_rates"."rate" as "rate",
            "payroll"."organization_contributions"."base" as "base",
            "payroll"."organization_contributions"."amount",
            "payroll"."organization_contributions"."created_at",
            "payroll"."organization_contributions"."updated_at",
            "payroll"."organization_contributions"."version"
          from
            "payroll"."organization_contributions"
            inner join "payroll"."organization_contribution_rates" on "payroll"."organization_contribution_rates"."id" = "payroll"."organization_contributions"."organization_contribution_rate_id"
          where
            (
              (
                "payroll"."organization_contributions"."organization_id" IN (
                  SELECT
                    organization_id
                  FROM
                    core.memberships
                  WHERE
                    user_id = auth.current_user_id ()
                )
              )
              and (
                subscription.organization_subscription_is_valid (
                  "payroll"."organization_contributions"."organization_id"
                )
              )
            )
        )
      )
      union all
      (
        select
          ('individual')::text as "type",
          "payroll"."individual_contributions"."id",
          "payroll"."individual_contributions"."organization_id",
          "payroll"."individual_contributions"."payslip_id",
          (
            "payroll"."individual_contribution_amounts"."contribution"
          )::text as "contribution",
          ("payroll"."individual_contributions"."payer")::text as "payer",
          (
            "payroll"."individual_contributions"."amount_method"
          )::text as "amount_method",
          NULL::numeric as "rate",
          NULL::numeric as "base",
          "payroll"."individual_contributions"."amount",
          "payroll"."individual_contributions"."created_at",
          "payroll"."individual_contributions"."updated_at",
          "payroll"."individual_contributions"."version"
        from
          "payroll"."individual_contributions"
          inner join "payroll"."individual_contribution_amounts" on "payroll"."individual_contribution_amounts"."id" = "payroll"."individual_contributions"."individual_contribution_amount_id"
        where
          (
            (
              "payroll"."individual_contributions"."organization_id" IN (
                SELECT
                  organization_id
                FROM
                  core.memberships
                WHERE
                  user_id = auth.current_user_id ()
              )
            )
            and (
              subscription.organization_subscription_is_valid (
                "payroll"."individual_contributions"."organization_id"
              )
            )
          )
      )
    )
    union all
    (
      select
        ('admin_cost')::text as "type",
        "payroll"."statutory_admin_costs"."id",
        "payroll"."statutory_admin_costs"."organization_id",
        "payroll"."statutory_admin_costs"."payslip_id",
        (
          "payroll"."statutory_admin_cost_rates"."contribution"
        )::text as "contribution",
        ("payroll"."statutory_admin_costs"."payer")::text as "payer",
        (NULL)::text as "amount_method",
        "payroll"."statutory_admin_cost_rates"."rate" as "rate",
        "payroll"."statutory_admin_costs"."base" as "base",
        "payroll"."statutory_admin_costs"."amount",
        "payroll"."statutory_admin_costs"."created_at",
        "payroll"."statutory_admin_costs"."updated_at",
        "payroll"."statutory_admin_costs"."version"
      from
        "payroll"."statutory_admin_costs"
        inner join "payroll"."statutory_admin_cost_rates" on "payroll"."statutory_admin_cost_rates"."id" = "payroll"."statutory_admin_costs"."statutory_admin_cost_rate_id"
      where
        (
          (
            "payroll"."statutory_admin_costs"."organization_id" IN (
              SELECT
                organization_id
              FROM
                core.memberships
              WHERE
                user_id = auth.current_user_id ()
            )
          )
          and (
            subscription.organization_subscription_is_valid (
              "payroll"."statutory_admin_costs"."organization_id"
            )
          )
        )
    )
  );

--> statement-breakpoint
CREATE VIEW "payroll"."payslip_lines_contributions"
WITH
  (security_barrier = true) AS (
    (
      select
        ('line')::text as "type",
        "id",
        "organization_id",
        "payslip_id",
        "wage_type_id" as "wage_type_id",
        "quantity" as "quantity",
        "unit_price" as "unit_price",
        (NULL)::text as "contribution_type",
        (NULL)::text as "contribution",
        (NULL)::text as "payer",
        (NULL)::text as "amount_method",
        NULL::numeric as "rate",
        NULL::numeric as "base",
        "amount",
        "created_at",
        "updated_at",
        "version"
      from
        "payroll"."lines"
      where
        (
          (
            "payroll"."lines"."organization_id" IN (
              SELECT
                organization_id
              FROM
                core.memberships
              WHERE
                user_id = auth.current_user_id ()
            )
          )
          and (
            subscription.organization_subscription_is_valid ("payroll"."lines"."organization_id")
          )
        )
    )
    union all
    (
      select
        ('contribution')::text as "type",
        "id",
        "organization_id",
        "payslip_id",
        NULL::uuid as "wage_type_id",
        NULL::numeric as "quantity",
        NULL::numeric as "unit_price",
        ("payslip_contributions"."type")::text as "contribution_type",
        ("payslip_contributions"."contribution")::text as "contribution",
        ("payslip_contributions"."payer")::text as "payer",
        "amount_method",
        "rate",
        "base",
        "amount",
        "created_at",
        "updated_at",
        "version"
      from
        "payroll"."payslip_contributions"
    )
  );

--> statement-breakpoint
CREATE VIEW "payroll"."payslip_statutory_scope"
WITH
  (security_barrier = true) AS (
    select
      "payroll"."payslips"."id" as "payslip_id",
      "payroll"."payslips"."organization_id",
      coalesce(
        not "payroll"."employments"."statutory_contributions_exempt"
        and "employee_ages"."contributions_start_on" <= "payroll"."payslips"."end_on",
        false
      ) as "pays_social_security",
      coalesce(
        not "payroll"."employments"."statutory_contributions_exempt"
        and "employee_ages"."contributions_start_on" <= "payroll"."payslips"."end_on"
        and not (
          "payroll"."payslips"."end_on" >= date_trunc('month', "employee_ages"."retires_on") + interval '1 month'
        ),
        false
      ) as "pays_unemployment_insurance",
      coalesce(
        not "payroll"."employments"."statutory_contributions_exempt"
        and "employee_ages"."contributions_start_on" <= "payroll"."payslips"."end_on"
        and "payroll"."payslips"."end_on" >= date_trunc('month', "employee_ages"."retires_on") + interval '1 month'
        and not exists (
          select
            "id"
          from
            "payroll"."exemption_waivers"
          where
            (
              (
                "payroll"."exemption_waivers"."employment_id" = "payroll"."payslips"."employment_id"
              )
              and ("payroll"."exemption_waivers"."type" = 'retiree')
              and (
                "payroll"."exemption_waivers"."start_year" <= extract(
                  year
                  from
                    "payroll"."payslips"."start_on"
                )
              )
              and (
                (
                  (
                    ("payroll"."exemption_waivers"."end_year" is null)
                  )
                  or (
                    "payroll"."exemption_waivers"."end_year" >= extract(
                      year
                      from
                        "payroll"."payslips"."start_on"
                    )
                  )
                )
              )
            )
        ),
        false
      ) as "has_retiree_exemption",
      coalesce(
        not "payroll"."employments"."statutory_contributions_exempt"
        and "employee_ages"."contributions_start_on" <= "payroll"."payslips"."end_on"
        and not (
          not "payroll"."employments"."statutory_contributions_exempt"
          and "employee_ages"."contributions_start_on" <= "payroll"."payslips"."end_on"
          and "payroll"."payslips"."end_on" >= date_trunc('month', "employee_ages"."retires_on") + interval '1 month'
          and not exists (
            select
              "id"
            from
              "payroll"."exemption_waivers"
            where
              (
                (
                  "payroll"."exemption_waivers"."employment_id" = "payroll"."payslips"."employment_id"
                )
                and ("payroll"."exemption_waivers"."type" = 'retiree')
                and (
                  "payroll"."exemption_waivers"."start_year" <= extract(
                    year
                    from
                      "payroll"."payslips"."start_on"
                  )
                )
                and (
                  (
                    (
                      ("payroll"."exemption_waivers"."end_year" is null)
                    )
                    or (
                      "payroll"."exemption_waivers"."end_year" >= extract(
                        year
                        from
                          "payroll"."payslips"."start_on"
                      )
                    )
                  )
                )
              )
          )
        )
        and not exists (
          select
            "id"
          from
            "payroll"."exemption_waivers"
          where
            (
              (
                "payroll"."exemption_waivers"."employment_id" = "payroll"."payslips"."employment_id"
              )
              and (
                "payroll"."exemption_waivers"."type" = 'small_salary'
              )
              and (
                "payroll"."exemption_waivers"."start_year" <= extract(
                  year
                  from
                    "payroll"."payslips"."start_on"
                )
              )
              and (
                (
                  (
                    ("payroll"."exemption_waivers"."end_year" is null)
                  )
                  or (
                    "payroll"."exemption_waivers"."end_year" >= extract(
                      year
                      from
                        "payroll"."payslips"."start_on"
                    )
                  )
                )
              )
            )
        ),
        false
      ) as "has_small_salary_exemption"
    from
      "payroll"."payslips"
      inner join "payroll"."employments" on "payroll"."employments"."id" = "payroll"."payslips"."employment_id"
      inner join "payroll"."employee_ages" on "employee_ages"."employee_id" = "payroll"."employments"."employee_id"
    where
      (
        (
          "payroll"."payslips"."organization_id" IN (
            SELECT
              organization_id
            FROM
              core.memberships
            WHERE
              user_id = auth.current_user_id ()
          )
        )
        and (
          subscription.organization_subscription_is_valid ("payroll"."payslips"."organization_id")
        )
      )
  );

--> statement-breakpoint
CREATE VIEW "payroll"."salary_certificate_boxes"
WITH
  (security_barrier = true) AS (
    select
      "payroll"."salary_certificates"."id" as "salary_certificate_id",
      "payroll"."salary_certificates"."organization_id",
      "payroll"."wage_types"."salary_certificate_box",
      (
        sum(
          ROUND(
            case
              when "payroll"."wage_types"."kind" = 'deduction' then - "payslip_lines_contributions"."amount"
              else "payslip_lines_contributions"."amount"
            end * "payroll"."payslips"."exchange_rate" * power(
              10::numeric,
              "base_currencies"."decimals" - "core"."currencies"."decimals"
            )
          )
        )
      )::numeric(78, 0) as "amount",
      jsonb_agg(
        distinct jsonb_build_object(
          'code',
          "payroll"."wage_types"."code",
          'name',
          "payroll"."wage_types"."name"
        )
      ) as "wage_types"
    from
      "payroll"."payslip_lines_contributions"
      inner join "payroll"."payslips" on "payroll"."payslips"."id" = "payslip_lines_contributions"."payslip_id"
      inner join "payroll"."employments" on "payroll"."employments"."id" = "payroll"."payslips"."employment_id"
      inner join "payroll"."salary_certificates" on (
        (
          "payroll"."salary_certificates"."employee_id" = "payroll"."employments"."employee_id"
        )
        and (
          "payroll"."salary_certificates"."year" = extract(
            year
            from
              "payroll"."payslips"."start_on"
          )
        )
      )
      left join "payroll"."system_wage_types" on (
        (
          "payroll"."system_wage_types"."organization_id" = "payslip_lines_contributions"."organization_id"
        )
        and (
          (
            (
              "payslip_lines_contributions"."type" = 'contribution'
            )
            and (
              "payslip_lines_contributions"."payer" = 'employee'
            )
            and (
              "payslip_lines_contributions"."contribution_type" <> 'admin_cost'
            )
          )
        )
        and (
          "payroll"."system_wage_types"."purpose" = case "payslip_lines_contributions"."contribution"
            when 'social_security' then 'social_security_contribution'::payroll.system_wage_type_purpose
            when 'unemployment_insurance' then 'unemployment_insurance_contribution'::payroll.system_wage_type_purpose
            when 'non_occupational_accident_insurance' then 'accident_insurance_contribution'::payroll.system_wage_type_purpose
            when 'sickness_insurance' then 'sickness_insurance_contribution'::payroll.system_wage_type_purpose
            when 'occupational_pension' then 'occupational_pension_contribution'::payroll.system_wage_type_purpose
          end
        )
      )
      inner join "payroll"."wage_types" on "payroll"."wage_types"."id" = coalesce(
        "payslip_lines_contributions"."wage_type_id",
        "payroll"."system_wage_types"."wage_type_id"
      )
      inner join "core"."currencies" on "core"."currencies"."code" = "payroll"."payslips"."currency"
      inner join "core"."accounting_settings" on "core"."accounting_settings"."organization_id" = "payroll"."payslips"."organization_id"
      inner join "core"."currencies" "base_currencies" on "base_currencies"."code" = "core"."accounting_settings"."base_currency"
    where
      (
        (
          "payroll"."payslips"."status" in ('issued', 'paid')
        )
        and (
          (
            "payroll"."wage_types"."salary_certificate_box" is not null
          )
        )
        and (
          (
            (
              "payroll"."salary_certificates"."organization_id" IN (
                SELECT
                  organization_id
                FROM
                  core.memberships
                WHERE
                  user_id = auth.current_user_id ()
              )
            )
            and (
              subscription.organization_subscription_is_valid ("payroll"."salary_certificates"."organization_id")
            )
          )
        )
      )
    group by
      "payroll"."salary_certificates"."id",
      "payroll"."salary_certificates"."organization_id",
      "payroll"."wage_types"."salary_certificate_box"
  );

--> statement-breakpoint
CREATE POLICY "batch_exchange_rates_select_policy" ON "payroll"."batch_exchange_rates" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."batch_exchange_rates"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batch_exchange_rates_update_policy" ON "payroll"."batch_exchange_rates" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."batch_exchange_rates"."organization_id" IN (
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
CREATE POLICY "batch_exchange_rates_delete_policy" ON "payroll"."batch_exchange_rates" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."batch_exchange_rates"."organization_id" IN (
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
CREATE POLICY "batch_exchange_rates_insert_policy" ON "payroll"."batch_exchange_rates" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."batch_exchange_rates"."organization_id" IN (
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
CREATE POLICY "batch_exchange_rates_subscription_policy" ON "payroll"."batch_exchange_rates" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."batch_exchange_rates"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."batch_exchange_rates"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "batch_journal_entries_select_policy" ON "payroll"."batch_journal_entries" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."batch_journal_entries"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batch_journal_entries_update_policy" ON "payroll"."batch_journal_entries" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."batch_journal_entries"."organization_id" IN (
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
CREATE POLICY "batch_journal_entries_delete_policy" ON "payroll"."batch_journal_entries" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."batch_journal_entries"."organization_id" IN (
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
CREATE POLICY "batch_journal_entries_insert_policy" ON "payroll"."batch_journal_entries" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."batch_journal_entries"."organization_id" IN (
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
CREATE POLICY "batch_journal_entries_subscription_policy" ON "payroll"."batch_journal_entries" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."batch_journal_entries"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."batch_journal_entries"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "batches_select_policy" ON "payroll"."batches" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."batches"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "batches_update_policy" ON "payroll"."batches" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."batches"."organization_id" IN (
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
CREATE POLICY "batches_delete_policy" ON "payroll"."batches" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."batches"."organization_id" IN (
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
CREATE POLICY "batches_insert_policy" ON "payroll"."batches" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."batches"."organization_id" IN (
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
CREATE POLICY "batches_subscription_policy" ON "payroll"."batches" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."batches"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."batches"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "bank_relations_select_policy" ON "payroll"."bank_relations" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."bank_relations"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "bank_relations_update_policy" ON "payroll"."bank_relations" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."bank_relations"."organization_id" IN (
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
CREATE POLICY "bank_relations_delete_policy" ON "payroll"."bank_relations" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."bank_relations"."organization_id" IN (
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
CREATE POLICY "bank_relations_insert_policy" ON "payroll"."bank_relations" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."bank_relations"."organization_id" IN (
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
CREATE POLICY "bank_relations_subscription_policy" ON "payroll"."bank_relations" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."bank_relations"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."bank_relations"."organization_id")
  );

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
CREATE POLICY "employment_aggregates_select_policy" ON "payroll"."employment_aggregates" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."employment_aggregates"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employment_contributions_select_policy" ON "payroll"."employment_contributions" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."employment_contributions"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "employment_contributions_update_policy" ON "payroll"."employment_contributions" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."employment_contributions"."organization_id" IN (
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
CREATE POLICY "employment_contributions_delete_policy" ON "payroll"."employment_contributions" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."employment_contributions"."organization_id" IN (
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
CREATE POLICY "employment_contributions_insert_policy" ON "payroll"."employment_contributions" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."employment_contributions"."organization_id" IN (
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
CREATE POLICY "employment_contributions_subscription_policy" ON "payroll"."employment_contributions" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."employment_contributions"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."employment_contributions"."organization_id"
    )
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

--> statement-breakpoint
CREATE POLICY "exemption_waivers_select_policy" ON "payroll"."exemption_waivers" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."exemption_waivers"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "exemption_waivers_update_policy" ON "payroll"."exemption_waivers" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."exemption_waivers"."organization_id" IN (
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
CREATE POLICY "exemption_waivers_delete_policy" ON "payroll"."exemption_waivers" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."exemption_waivers"."organization_id" IN (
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
CREATE POLICY "exemption_waivers_insert_policy" ON "payroll"."exemption_waivers" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."exemption_waivers"."organization_id" IN (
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
CREATE POLICY "exemption_waivers_subscription_policy" ON "payroll"."exemption_waivers" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."exemption_waivers"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."exemption_waivers"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "individual_contribution_amounts_select_policy" ON "payroll"."individual_contribution_amounts" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."individual_contribution_amounts"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "individual_contribution_amounts_update_policy" ON "payroll"."individual_contribution_amounts" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."individual_contribution_amounts"."organization_id" IN (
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
CREATE POLICY "individual_contribution_amounts_delete_policy" ON "payroll"."individual_contribution_amounts" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."individual_contribution_amounts"."organization_id" IN (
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
CREATE POLICY "individual_contribution_amounts_insert_policy" ON "payroll"."individual_contribution_amounts" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."individual_contribution_amounts"."organization_id" IN (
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
CREATE POLICY "individual_contribution_amounts_subscription_policy" ON "payroll"."individual_contribution_amounts" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."individual_contribution_amounts"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."individual_contribution_amounts"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "contacts_select_policy" ON "core"."contacts" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "core"."contacts"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "contacts_update_policy" ON "core"."contacts" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "core"."contacts"."organization_id" IN (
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
CREATE POLICY "contacts_delete_policy" ON "core"."contacts" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "core"."contacts"."organization_id" IN (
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
CREATE POLICY "contacts_insert_policy" ON "core"."contacts" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "core"."contacts"."organization_id" IN (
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
CREATE POLICY "contacts_subscription_policy" ON "core"."contacts" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("core"."contacts"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("core"."contacts"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "organization_contribution_rates_select_policy" ON "payroll"."organization_contribution_rates" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."organization_contribution_rates"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "organization_contribution_rates_update_policy" ON "payroll"."organization_contribution_rates" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."organization_contribution_rates"."organization_id" IN (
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
CREATE POLICY "organization_contribution_rates_delete_policy" ON "payroll"."organization_contribution_rates" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."organization_contribution_rates"."organization_id" IN (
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
CREATE POLICY "organization_contribution_rates_insert_policy" ON "payroll"."organization_contribution_rates" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."organization_contribution_rates"."organization_id" IN (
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
CREATE POLICY "organization_contribution_rates_subscription_policy" ON "payroll"."organization_contribution_rates" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."organization_contribution_rates"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."organization_contribution_rates"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "payroll_settings_select_policy" ON "core"."payroll_settings" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "core"."payroll_settings"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payroll_settings_update_policy" ON "core"."payroll_settings" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "core"."payroll_settings"."organization_id" IN (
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
CREATE POLICY "payroll_settings_delete_policy" ON "core"."payroll_settings" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "core"."payroll_settings"."organization_id" IN (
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
CREATE POLICY "payroll_settings_insert_policy" ON "core"."payroll_settings" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "core"."payroll_settings"."organization_id" IN (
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
CREATE POLICY "payroll_settings_subscription_policy" ON "core"."payroll_settings" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("core"."payroll_settings"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("core"."payroll_settings"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "payslip_aggregates_select_policy" ON "payroll"."payslip_aggregates" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."payslip_aggregates"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "individual_contributions_select_policy" ON "payroll"."individual_contributions" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."individual_contributions"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "individual_contributions_update_policy" ON "payroll"."individual_contributions" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."individual_contributions"."organization_id" IN (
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
CREATE POLICY "individual_contributions_delete_policy" ON "payroll"."individual_contributions" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."individual_contributions"."organization_id" IN (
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
CREATE POLICY "individual_contributions_insert_policy" ON "payroll"."individual_contributions" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."individual_contributions"."organization_id" IN (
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
CREATE POLICY "individual_contributions_subscription_policy" ON "payroll"."individual_contributions" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."individual_contributions"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."individual_contributions"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "payslip_journal_entries_select_policy" ON "payroll"."payslip_journal_entries" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."payslip_journal_entries"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payslip_journal_entries_update_policy" ON "payroll"."payslip_journal_entries" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."payslip_journal_entries"."organization_id" IN (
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
CREATE POLICY "payslip_journal_entries_delete_policy" ON "payroll"."payslip_journal_entries" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."payslip_journal_entries"."organization_id" IN (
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
CREATE POLICY "payslip_journal_entries_insert_policy" ON "payroll"."payslip_journal_entries" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."payslip_journal_entries"."organization_id" IN (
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
CREATE POLICY "payslip_journal_entries_subscription_policy" ON "payroll"."payslip_journal_entries" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."payslip_journal_entries"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."payslip_journal_entries"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "lines_select_policy" ON "payroll"."lines" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."lines"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "lines_update_policy" ON "payroll"."lines" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."lines"."organization_id" IN (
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
CREATE POLICY "lines_delete_policy" ON "payroll"."lines" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."lines"."organization_id" IN (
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
CREATE POLICY "lines_insert_policy" ON "payroll"."lines" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."lines"."organization_id" IN (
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
CREATE POLICY "lines_subscription_policy" ON "payroll"."lines" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."lines"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."lines"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "organization_contributions_select_policy" ON "payroll"."organization_contributions" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."organization_contributions"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "organization_contributions_update_policy" ON "payroll"."organization_contributions" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."organization_contributions"."organization_id" IN (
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
CREATE POLICY "organization_contributions_delete_policy" ON "payroll"."organization_contributions" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."organization_contributions"."organization_id" IN (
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
CREATE POLICY "organization_contributions_insert_policy" ON "payroll"."organization_contributions" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."organization_contributions"."organization_id" IN (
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
CREATE POLICY "organization_contributions_subscription_policy" ON "payroll"."organization_contributions" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."organization_contributions"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."organization_contributions"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_admin_costs_select_policy" ON "payroll"."statutory_admin_costs" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."statutory_admin_costs"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_admin_costs_update_policy" ON "payroll"."statutory_admin_costs" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."statutory_admin_costs"."organization_id" IN (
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
CREATE POLICY "statutory_admin_costs_delete_policy" ON "payroll"."statutory_admin_costs" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."statutory_admin_costs"."organization_id" IN (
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
CREATE POLICY "statutory_admin_costs_insert_policy" ON "payroll"."statutory_admin_costs" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."statutory_admin_costs"."organization_id" IN (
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
CREATE POLICY "statutory_admin_costs_subscription_policy" ON "payroll"."statutory_admin_costs" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."statutory_admin_costs"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."statutory_admin_costs"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_contributions_select_policy" ON "payroll"."statutory_contributions" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."statutory_contributions"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_contributions_update_policy" ON "payroll"."statutory_contributions" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."statutory_contributions"."organization_id" IN (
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
CREATE POLICY "statutory_contributions_delete_policy" ON "payroll"."statutory_contributions" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."statutory_contributions"."organization_id" IN (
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
CREATE POLICY "statutory_contributions_insert_policy" ON "payroll"."statutory_contributions" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."statutory_contributions"."organization_id" IN (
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
CREATE POLICY "statutory_contributions_subscription_policy" ON "payroll"."statutory_contributions" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."statutory_contributions"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."statutory_contributions"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "payslips_select_policy" ON "payroll"."payslips" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."payslips"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "payslips_update_policy" ON "payroll"."payslips" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."payslips"."organization_id" IN (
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
CREATE POLICY "payslips_delete_policy" ON "payroll"."payslips" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."payslips"."organization_id" IN (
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
CREATE POLICY "payslips_insert_policy" ON "payroll"."payslips" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."payslips"."organization_id" IN (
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
CREATE POLICY "payslips_subscription_policy" ON "payroll"."payslips" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."payslips"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."payslips"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "positions_select_policy" ON "payroll"."positions" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."positions"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "positions_update_policy" ON "payroll"."positions" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."positions"."organization_id" IN (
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
CREATE POLICY "positions_delete_policy" ON "payroll"."positions" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."positions"."organization_id" IN (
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
CREATE POLICY "positions_insert_policy" ON "payroll"."positions" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."positions"."organization_id" IN (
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
CREATE POLICY "positions_subscription_policy" ON "payroll"."positions" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."positions"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."positions"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "salary_certificate_attributes_select_policy" ON "payroll"."salary_certificate_attributes" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."salary_certificate_attributes"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "salary_certificate_attributes_update_policy" ON "payroll"."salary_certificate_attributes" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."salary_certificate_attributes"."organization_id" IN (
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
CREATE POLICY "salary_certificate_attributes_delete_policy" ON "payroll"."salary_certificate_attributes" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."salary_certificate_attributes"."organization_id" IN (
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
CREATE POLICY "salary_certificate_attributes_insert_policy" ON "payroll"."salary_certificate_attributes" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."salary_certificate_attributes"."organization_id" IN (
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
CREATE POLICY "salary_certificate_attributes_subscription_policy" ON "payroll"."salary_certificate_attributes" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."salary_certificate_attributes"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."salary_certificate_attributes"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "salary_certificates_select_policy" ON "payroll"."salary_certificates" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."salary_certificates"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "salary_certificates_update_policy" ON "payroll"."salary_certificates" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."salary_certificates"."organization_id" IN (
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
CREATE POLICY "salary_certificates_delete_policy" ON "payroll"."salary_certificates" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."salary_certificates"."organization_id" IN (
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
CREATE POLICY "salary_certificates_insert_policy" ON "payroll"."salary_certificates" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."salary_certificates"."organization_id" IN (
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
CREATE POLICY "salary_certificates_subscription_policy" ON "payroll"."salary_certificates" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."salary_certificates"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."salary_certificates"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "statutory_admin_cost_rates_select_policy" ON "payroll"."statutory_admin_cost_rates" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."statutory_admin_cost_rates"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_admin_cost_rates_update_policy" ON "payroll"."statutory_admin_cost_rates" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."statutory_admin_cost_rates"."organization_id" IN (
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
CREATE POLICY "statutory_admin_cost_rates_delete_policy" ON "payroll"."statutory_admin_cost_rates" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."statutory_admin_cost_rates"."organization_id" IN (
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
CREATE POLICY "statutory_admin_cost_rates_insert_policy" ON "payroll"."statutory_admin_cost_rates" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."statutory_admin_cost_rates"."organization_id" IN (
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
CREATE POLICY "statutory_admin_cost_rates_subscription_policy" ON "payroll"."statutory_admin_cost_rates" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."statutory_admin_cost_rates"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."statutory_admin_cost_rates"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "statutory_ages_select_policy" ON "payroll"."statutory_ages" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (true);

--> statement-breakpoint
CREATE POLICY "statutory_ages_insert_policy" ON "payroll"."statutory_ages" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (false);

--> statement-breakpoint
CREATE POLICY "statutory_ages_update_policy" ON "payroll"."statutory_ages" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "statutory_ages_delete_policy" ON "payroll"."statutory_ages" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "statutory_contribution_rates_select_policy" ON "payroll"."statutory_contribution_rates" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (true);

--> statement-breakpoint
CREATE POLICY "statutory_contribution_rates_insert_policy" ON "payroll"."statutory_contribution_rates" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (false);

--> statement-breakpoint
CREATE POLICY "statutory_contribution_rates_update_policy" ON "payroll"."statutory_contribution_rates" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "statutory_contribution_rates_delete_policy" ON "payroll"."statutory_contribution_rates" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "system_wage_types_select_policy" ON "payroll"."system_wage_types" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."system_wage_types"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "system_wage_types_update_policy" ON "payroll"."system_wage_types" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."system_wage_types"."organization_id" IN (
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
CREATE POLICY "system_wage_types_delete_policy" ON "payroll"."system_wage_types" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."system_wage_types"."organization_id" IN (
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
CREATE POLICY "system_wage_types_insert_policy" ON "payroll"."system_wage_types" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."system_wage_types"."organization_id" IN (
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
CREATE POLICY "system_wage_types_subscription_policy" ON "payroll"."system_wage_types" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."system_wage_types"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."system_wage_types"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_select_policy" ON "payroll"."wage_type_contributions" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."wage_type_contributions"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_update_policy" ON "payroll"."wage_type_contributions" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."wage_type_contributions"."organization_id" IN (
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
CREATE POLICY "wage_type_contributions_delete_policy" ON "payroll"."wage_type_contributions" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."wage_type_contributions"."organization_id" IN (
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
CREATE POLICY "wage_type_contributions_insert_policy" ON "payroll"."wage_type_contributions" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."wage_type_contributions"."organization_id" IN (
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
CREATE POLICY "wage_type_contributions_subscription_policy" ON "payroll"."wage_type_contributions" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid (
    "payroll"."wage_type_contributions"."organization_id"
  )
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid (
      "payroll"."wage_type_contributions"."organization_id"
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_templates_select_policy" ON "templates"."wage_type_contributions" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (true);

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_templates_insert_policy" ON "templates"."wage_type_contributions" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (false);

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_templates_update_policy" ON "templates"."wage_type_contributions" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "wage_type_contributions_templates_delete_policy" ON "templates"."wage_type_contributions" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "wage_type_ledger_accounts_templates_select_policy" ON "templates"."wage_type_ledger_accounts" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (true);

--> statement-breakpoint
CREATE POLICY "wage_type_ledger_accounts_templates_insert_policy" ON "templates"."wage_type_ledger_accounts" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (false);

--> statement-breakpoint
CREATE POLICY "wage_type_ledger_accounts_templates_update_policy" ON "templates"."wage_type_ledger_accounts" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "wage_type_ledger_accounts_templates_delete_policy" ON "templates"."wage_type_ledger_accounts" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "wage_types_select_policy" ON "payroll"."wage_types" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."wage_types"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wage_types_update_policy" ON "payroll"."wage_types" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."wage_types"."organization_id" IN (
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
CREATE POLICY "wage_types_delete_policy" ON "payroll"."wage_types" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."wage_types"."organization_id" IN (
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
CREATE POLICY "wage_types_insert_policy" ON "payroll"."wage_types" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."wage_types"."organization_id" IN (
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
CREATE POLICY "wage_types_subscription_policy" ON "payroll"."wage_types" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."wage_types"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."wage_types"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "wage_types_templates_select_policy" ON "templates"."wage_types" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (true);

--> statement-breakpoint
CREATE POLICY "wage_types_templates_insert_policy" ON "templates"."wage_types" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (false);

--> statement-breakpoint
CREATE POLICY "wage_types_templates_update_policy" ON "templates"."wage_types" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "wage_types_templates_delete_policy" ON "templates"."wage_types" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (false);

--> statement-breakpoint
CREATE POLICY "wages_select_policy" ON "payroll"."wages" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."wages"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "wages_update_policy" ON "payroll"."wages" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."wages"."organization_id" IN (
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
CREATE POLICY "wages_delete_policy" ON "payroll"."wages" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."wages"."organization_id" IN (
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
CREATE POLICY "wages_insert_policy" ON "payroll"."wages" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."wages"."organization_id" IN (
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
CREATE POLICY "wages_subscription_policy" ON "payroll"."wages" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."wages"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."wages"."organization_id")
  );

--> statement-breakpoint
CREATE POLICY "working_schedules_select_policy" ON "payroll"."working_schedules" AS PERMISSIVE FOR
SELECT
  TO "authenticated_user" USING (
    "payroll"."working_schedules"."organization_id" IN (
      SELECT
        organization_id
      FROM
        core.memberships
      WHERE
        user_id = auth.current_user_id ()
    )
  );

--> statement-breakpoint
CREATE POLICY "working_schedules_update_policy" ON "payroll"."working_schedules" AS PERMISSIVE
FOR UPDATE
  TO "authenticated_user" USING (
    "payroll"."working_schedules"."organization_id" IN (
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
CREATE POLICY "working_schedules_delete_policy" ON "payroll"."working_schedules" AS PERMISSIVE FOR DELETE TO "authenticated_user" USING (
  "payroll"."working_schedules"."organization_id" IN (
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
CREATE POLICY "working_schedules_insert_policy" ON "payroll"."working_schedules" AS PERMISSIVE FOR INSERT TO "authenticated_user"
WITH
  CHECK (
    "payroll"."working_schedules"."organization_id" IN (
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
CREATE POLICY "working_schedules_subscription_policy" ON "payroll"."working_schedules" AS RESTRICTIVE FOR ALL TO "authenticated_user" USING (
  subscription.organization_subscription_is_valid ("payroll"."working_schedules"."organization_id")
)
WITH
  CHECK (
    subscription.organization_subscription_is_valid ("payroll"."working_schedules"."organization_id")
  );

--> statement-breakpoint
DROP TYPE "core"."document_type";

--> statement-breakpoint
DROP TYPE "ledger"."system_account_purpose";
