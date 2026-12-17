export enum TriggeredJobKey {
  PdfInvoice = "pdf-invoice",
  Migration = "migration",
  Mail = "mail",
  Export = "export",
  DraftPayslips = "draft-payslips",
  IssuePayslips = "issue-payslips",
  PayPayslips = "pay-payslips",
  IssueSalaryCertificates = "issue-salary-certificates",
  PdfSalaryCertificates = "pdf-salary-certificates",
}

export enum MailJobType {
  SubscriptionTrialReminder = "subscription-trial-reminder",
}

export enum PdfSalaryCertificatesOutput {
  // One PDF, one certificate per page
  Joined = "joined",
  // One PDF per certificate, in a zip
  Split = "split",
}

export enum StoragePath {
  Invoices = "invoices",
  Organizations = "organizations",
  SalaryCertificates = "salary-certificates",
}
