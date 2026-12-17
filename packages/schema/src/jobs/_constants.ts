export enum TriggeredJobKey {
  PdfInvoice = "pdf-invoice",
  Migration = "migration",
  Mail = "mail",
  Export = "export",
  DraftPayslips = "draft-payslips",
  IssuePayslips = "issue-payslips",
  PayPayslips = "pay-payslips",
  IssueSalaryCertificates = "issue-salary-certificates",
}

export enum MailJobType {
  SubscriptionTrialReminder = "subscription-trial-reminder",
}

export enum StoragePath {
  Invoices = "invoices",
  Organizations = "organizations",
}
