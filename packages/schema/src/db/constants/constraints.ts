export enum CheckConstraint {
  DEBIT_OR_CREDIT_ONE_POSITIVE = "debit_or_credit_one_positive",
  DEBIT_OR_CREDIT_NOT_BOTH = "debit_or_credit_not_both",
  PERIODS_END_AFTER_START = "periods_end_after_start",
  VAT_PERIODS_END_AFTER_START = "vat_periods_end_after_start",
  NET_RATE_REQUIRED_FOR_NET_RATE_TAX = "net_rate_required_for_net_rate_tax",
  LINES_QUANTITY_NON_NEGATIVE = "lines_quantity_non_negative",
  LINES_UNIT_PRICE_NON_NEGATIVE = "lines_unit_price_non_negative",
  BILLING_SETTINGS_PAYMENT_TERM_DAYS_NON_NEGATIVE = "billing_settings_payment_term_days_non_negative",
  CLIENT_BILLING_SETTINGS_PAYMENT_TERM_DAYS_NON_NEGATIVE = "client_billing_settings_payment_term_days_non_negative",
  TEMPLATE_CONTENTS_HTML_MAX_LENGTH = "template_contents_html_max_length",
  EMPLOYEES_NATIONALITY_FORMAT = "employees_nationality_format",
  EMPLOYEES_RESIDENCE_CATEGORY_UNLESS_SWISS = "employees_residence_category_unless_swiss",
  EMPLOYEES_CIVIL_STATUS_ON_UNLESS_SINGLE_OR_UNKNOWN = "employees_civil_status_on_unless_single_or_unknown",
  EMPLOYEES_CIVIL_STATUS_ON_AFTER_BORN_ON = "employees_civil_status_on_after_born_on",
  EMPLOYEES_LANGUAGE = "employees_language",
  EMPLOYMENTS_END_AFTER_START = "employments_end_after_start",
  POSITIONS_END_AFTER_START = "positions_end_after_start",
  POSITIONS_ACTIVITY_RATE_IF_STEADY = "positions_activity_rate_if_steady",
  POSITIONS_ACTIVITY_RATE_POSITIVE = "positions_activity_rate_positive",
  WORKING_SCHEDULES_WEEKLY_HOURS_POSITIVE = "working_schedules_weekly_hours_positive",
  WORKING_SCHEDULES_WEEKLY_HOURS_MAX = "working_schedules_weekly_hours_max",
  WAGES_END_AFTER_START = "wages_end_after_start",
  WAGES_ONE_TIME_SINGLE_DAY = "wages_one_time_single_day",
  WAGES_QUANTITY_NON_NEGATIVE = "wages_quantity_non_negative",
  WAGES_UNIT_PRICE_NON_NEGATIVE = "wages_unit_price_non_negative",
  BATCHES_CALENDAR_MONTH = "batches_calendar_month",
  EXEMPTION_WAIVERS_END_AFTER_START = "exemption_waivers_end_after_start",
  INDIVIDUAL_CONTRIBUTION_AMOUNTS_END_AFTER_START = "individual_contribution_amounts_end_after_start",
  INDIVIDUAL_CONTRIBUTION_AMOUNTS_AMOUNT_NON_NEGATIVE = "individual_contribution_amounts_amount_non_negative",
  ORGANIZATION_CONTRIBUTION_RATES_END_AFTER_START = "organization_contribution_rates_end_after_start",
  ORGANIZATION_CONTRIBUTION_RATES_RATE_NON_NEGATIVE = "organization_contribution_rates_rate_non_negative",
  ORGANIZATION_CONTRIBUTION_RATES_ANNUAL_MIN_SALARY_NON_NEGATIVE = "organization_contribution_rates_annual_min_salary_non_negative",
  ORGANIZATION_CONTRIBUTION_RATES_ANNUAL_MAX_SALARY_ABOVE_MIN = "organization_contribution_rates_annual_max_salary_above_min",
  STATUTORY_ADMIN_COST_RATES_END_AFTER_START = "statutory_admin_cost_rates_end_after_start",
  STATUTORY_ADMIN_COST_RATES_RATE_NON_NEGATIVE = "statutory_admin_cost_rates_rate_non_negative",
}

export const CHECK_CONSTRAINT_MESSAGES: Record<CheckConstraint, string> = {
  [CheckConstraint.DEBIT_OR_CREDIT_ONE_POSITIVE]: "Each posting needs a debit or a credit above 0",
  [CheckConstraint.DEBIT_OR_CREDIT_NOT_BOTH]: "A posting cannot have both a debit and a credit",
  [CheckConstraint.PERIODS_END_AFTER_START]: "The end of the period cannot be before its start",
  [CheckConstraint.VAT_PERIODS_END_AFTER_START]:
    "The end of the VAT period cannot be before its start",
  [CheckConstraint.NET_RATE_REQUIRED_FOR_NET_RATE_TAX]:
    "A net rate is required for a net rate tax, and only for it",
  [CheckConstraint.LINES_QUANTITY_NON_NEGATIVE]: "The quantity of a line cannot be negative",
  [CheckConstraint.LINES_UNIT_PRICE_NON_NEGATIVE]: "The unit price of a line cannot be negative",
  [CheckConstraint.BILLING_SETTINGS_PAYMENT_TERM_DAYS_NON_NEGATIVE]:
    "The payment term cannot be negative",
  [CheckConstraint.CLIENT_BILLING_SETTINGS_PAYMENT_TERM_DAYS_NON_NEGATIVE]:
    "The payment term of the client cannot be negative",
  [CheckConstraint.TEMPLATE_CONTENTS_HTML_MAX_LENGTH]:
    "The template cannot be longer than 262144 characters",
  [CheckConstraint.EMPLOYEES_NATIONALITY_FORMAT]:
    "The nationality must be a two-letter country code in capitals, or 11 or 22",
  [CheckConstraint.EMPLOYEES_RESIDENCE_CATEGORY_UNLESS_SWISS]:
    "A residence category is required for a foreign employee, and not allowed for a Swiss one",
  [CheckConstraint.EMPLOYEES_CIVIL_STATUS_ON_UNLESS_SINGLE_OR_UNKNOWN]:
    "The date of the civil status is required, unless it is single or unknown, where it must be empty",
  [CheckConstraint.EMPLOYEES_CIVIL_STATUS_ON_AFTER_BORN_ON]:
    "The date of the civil status cannot be before the date of birth",
  [CheckConstraint.EMPLOYEES_LANGUAGE]: "The language must be de, fr, it or en",
  [CheckConstraint.EMPLOYMENTS_END_AFTER_START]:
    "The end of the employment cannot be before its start",
  [CheckConstraint.POSITIONS_END_AFTER_START]: "The end of the position cannot be before its start",
  [CheckConstraint.POSITIONS_ACTIVITY_RATE_IF_STEADY]:
    "An activity rate is required for steady working time, and only for it",
  [CheckConstraint.POSITIONS_ACTIVITY_RATE_POSITIVE]: "The activity rate must be above 0",
  [CheckConstraint.WORKING_SCHEDULES_WEEKLY_HOURS_POSITIVE]: "The weekly hours must be above 0",
  [CheckConstraint.WORKING_SCHEDULES_WEEKLY_HOURS_MAX]: "The weekly hours cannot be more than 168",
  [CheckConstraint.WAGES_END_AFTER_START]: "The end of the wage cannot be before its start",
  [CheckConstraint.WAGES_ONE_TIME_SINGLE_DAY]: "A one-time wage must start and end on the same day",
  [CheckConstraint.WAGES_QUANTITY_NON_NEGATIVE]: "The quantity of a wage cannot be negative",
  [CheckConstraint.WAGES_UNIT_PRICE_NON_NEGATIVE]: "The unit price of a wage cannot be negative",
  [CheckConstraint.BATCHES_CALENDAR_MONTH]: "The payslips must cover one full calendar month",
  [CheckConstraint.EXEMPTION_WAIVERS_END_AFTER_START]:
    "The last year of the waiver cannot be before its first year",
  [CheckConstraint.INDIVIDUAL_CONTRIBUTION_AMOUNTS_END_AFTER_START]:
    "The end of the contribution cannot be before its start",
  [CheckConstraint.INDIVIDUAL_CONTRIBUTION_AMOUNTS_AMOUNT_NON_NEGATIVE]:
    "The amount of the contribution cannot be negative",
  [CheckConstraint.ORGANIZATION_CONTRIBUTION_RATES_END_AFTER_START]:
    "The end of the contribution rate cannot be before its start",
  [CheckConstraint.ORGANIZATION_CONTRIBUTION_RATES_RATE_NON_NEGATIVE]:
    "The contribution rate cannot be negative",
  [CheckConstraint.ORGANIZATION_CONTRIBUTION_RATES_ANNUAL_MIN_SALARY_NON_NEGATIVE]:
    "The minimum annual salary cannot be negative",
  [CheckConstraint.ORGANIZATION_CONTRIBUTION_RATES_ANNUAL_MAX_SALARY_ABOVE_MIN]:
    "The maximum annual salary must be above the minimum",
  [CheckConstraint.STATUTORY_ADMIN_COST_RATES_END_AFTER_START]:
    "The end of the administration cost rate cannot be before its start",
  [CheckConstraint.STATUTORY_ADMIN_COST_RATES_RATE_NON_NEGATIVE]:
    "The administration cost rate cannot be negative",
};

export enum UniqueConstraint {
  ACCOUNTS_ORG_CODE_UIDX = "accounts_org_code_uidx",
  SYSTEM_ACCOUNTS_ORG_PURPOSE_UIDX = "system_accounts_org_purpose_uidx",
  SYSTEM_ACCOUNTS_ORG_ACCOUNT_UIDX = "system_accounts_org_account_uidx",
  PERIODS_ORG_START_UQ = "periods_org_start_uq",
  VAT_PERIODS_ORG_START_UIDX = "vat_periods_org_start_uidx",
  VAT_SETTINGS_ORG_UIDX = "vat_settings_org_uidx",
  VAT_METHODS_PERIOD_UIDX = "vat_methods_period_uidx",
  BILLING_SETTINGS_ORG_UIDX = "billing_settings_org_uidx",
  ACCOUNTING_SETTINGS_ORG_UIDX = "accounting_settings_org_uidx",
  CLIENT_BILLING_SETTINGS_CLIENT_UIDX = "client_billing_settings_client_uidx",
  BANK_RELATIONS_ORG_IBAN_UIDX = "bank_relations_org_iban_uidx",
  BANK_RELATIONS_ORG_INVOICE_IBAN_UIDX = "bank_relations_org_invoice_iban_uidx",
  STATEMENTS_BANK_RELATION_BANK_STATEMENT_UIDX = "statements_bank_relation_bank_statement_uidx",
  DOCUMENT_TEMPLATES_ORG_TYPE_NAME_UQ = "document_templates_org_type_name_uq",
  TEMPLATE_CONTENTS_TEMPLATE_LANGUAGE_UQ = "template_contents_template_language_uq",
  INVITATIONS_ORG_EMAIL_UIDX = "invitations_org_email_uidx",
  EMPLOYEES_ORGANIZATION_SOCIAL_INSURANCE_NUMBER_UIDX = "employees_organization_social_insurance_number_uidx",
  BANK_RELATIONS_EMPLOYEE_ACTIVE_UIDX = "bank_relations_employee_active_uidx",
  WAGE_TYPES_ORGANIZATION_CODE_UIDX = "wage_types_organization_code_uidx",
  SYSTEM_WAGE_TYPES_ORG_PURPOSE_UIDX = "system_wage_types_org_purpose_uidx",
  SYSTEM_WAGE_TYPES_ORG_WAGE_TYPE_UIDX = "system_wage_types_org_wage_type_uidx",
  EMPLOYMENT_CONTRIBUTIONS_UNIQUE = "employment_contributions_unique",
  BATCH_EXCHANGE_RATES_BATCH_CURRENCY_UIDX = "batch_exchange_rates_batch_currency_uidx",
}

export const UNIQUE_CONSTRAINT_MESSAGES: Record<UniqueConstraint, string> = {
  [UniqueConstraint.ACCOUNTS_ORG_CODE_UIDX]: "An account with this number already exists",
  [UniqueConstraint.SYSTEM_ACCOUNTS_ORG_PURPOSE_UIDX]: "This purpose already has an account",
  [UniqueConstraint.SYSTEM_ACCOUNTS_ORG_ACCOUNT_UIDX]: "This account already has a purpose",
  [UniqueConstraint.PERIODS_ORG_START_UQ]: "A period already starts on this date",
  [UniqueConstraint.VAT_PERIODS_ORG_START_UIDX]: "A VAT period already starts on this date",
  [UniqueConstraint.VAT_SETTINGS_ORG_UIDX]: "The organization already has VAT settings",
  [UniqueConstraint.VAT_METHODS_PERIOD_UIDX]: "The period already has VAT methods",
  [UniqueConstraint.BILLING_SETTINGS_ORG_UIDX]: "The organization already has billing settings",
  [UniqueConstraint.ACCOUNTING_SETTINGS_ORG_UIDX]:
    "The organization already has accounting settings",
  [UniqueConstraint.CLIENT_BILLING_SETTINGS_CLIENT_UIDX]: "The client already has billing settings",
  [UniqueConstraint.BANK_RELATIONS_ORG_IBAN_UIDX]: "A bank account with this IBAN already exists",
  [UniqueConstraint.BANK_RELATIONS_ORG_INVOICE_IBAN_UIDX]:
    "Another bank account already uses this IBAN for invoices",
  [UniqueConstraint.STATEMENTS_BANK_RELATION_BANK_STATEMENT_UIDX]:
    "This bank statement is already imported",
  [UniqueConstraint.DOCUMENT_TEMPLATES_ORG_TYPE_NAME_UQ]:
    "A template with this name already exists",
  [UniqueConstraint.TEMPLATE_CONTENTS_TEMPLATE_LANGUAGE_UQ]:
    "The template already has a content in this language",
  [UniqueConstraint.INVITATIONS_ORG_EMAIL_UIDX]: "This email is already invited",
  [UniqueConstraint.EMPLOYEES_ORGANIZATION_SOCIAL_INSURANCE_NUMBER_UIDX]:
    "An employee with this social insurance number already exists",
  [UniqueConstraint.BANK_RELATIONS_EMPLOYEE_ACTIVE_UIDX]:
    "The employee already has an active bank account",
  [UniqueConstraint.WAGE_TYPES_ORGANIZATION_CODE_UIDX]:
    "A wage type with this number already exists",
  [UniqueConstraint.SYSTEM_WAGE_TYPES_ORG_PURPOSE_UIDX]: "This purpose already has a wage type",
  [UniqueConstraint.SYSTEM_WAGE_TYPES_ORG_WAGE_TYPE_UIDX]: "This wage type already has a purpose",
  [UniqueConstraint.EMPLOYMENT_CONTRIBUTIONS_UNIQUE]:
    "The employment already has this contribution",
  [UniqueConstraint.BATCH_EXCHANGE_RATES_BATCH_CURRENCY_UIDX]:
    "The payslips already have an exchange rate for this currency",
};

export enum ExclusionConstraint {
  PERIODS_NO_OVERLAP = "periods_no_overlap",
  VAT_PERIODS_NO_OVERLAP = "vat_periods_no_overlap",
  EMPLOYMENTS_NO_OVERLAP = "employments_no_overlap",
  POSITIONS_NO_OVERLAP = "positions_no_overlap",
  WAGES_NO_OVERLAP = "wages_no_overlap",
  PAYSLIPS_NO_OVERLAP = "payslips_no_overlap",
  ORGANIZATION_CONTRIBUTION_RATES_NO_OVERLAP = "organization_contribution_rates_no_overlap",
  STATUTORY_ADMIN_COST_RATES_NO_OVERLAP = "statutory_admin_cost_rates_no_overlap",
  INDIVIDUAL_CONTRIBUTION_AMOUNTS_NO_OVERLAP = "individual_contribution_amounts_no_overlap",
  EXEMPTION_WAIVERS_NO_OVERLAP = "exemption_waivers_no_overlap",
}

export const EXCLUSION_CONSTRAINT_MESSAGES: Record<ExclusionConstraint, string> = {
  [ExclusionConstraint.PERIODS_NO_OVERLAP]: "The period overlaps another one",
  [ExclusionConstraint.VAT_PERIODS_NO_OVERLAP]: "The VAT period overlaps another one",
  [ExclusionConstraint.EMPLOYMENTS_NO_OVERLAP]:
    "The employment overlaps another one of the employee",
  [ExclusionConstraint.POSITIONS_NO_OVERLAP]: "The position overlaps another one of the employment",
  [ExclusionConstraint.WAGES_NO_OVERLAP]: "The wage overlaps another one of the same wage type",
  [ExclusionConstraint.PAYSLIPS_NO_OVERLAP]: "The payslip overlaps another one of the employment",
  [ExclusionConstraint.ORGANIZATION_CONTRIBUTION_RATES_NO_OVERLAP]:
    "The contribution rate overlaps another one of the same contribution",
  [ExclusionConstraint.STATUTORY_ADMIN_COST_RATES_NO_OVERLAP]:
    "The administration cost rate overlaps another one of the same contribution",
  [ExclusionConstraint.INDIVIDUAL_CONTRIBUTION_AMOUNTS_NO_OVERLAP]:
    "The contribution amount overlaps another one of the same contribution",
  [ExclusionConstraint.EXEMPTION_WAIVERS_NO_OVERLAP]:
    "The waiver overlaps another one of the same type",
};
