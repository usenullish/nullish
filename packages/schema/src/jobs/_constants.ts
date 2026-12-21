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
  PdfPayslips = "pdf-payslips",
}

export enum MailJobType {
  SubscriptionTrialReminder = "subscription-trial-reminder",
}

export enum PdfOutput {
  // One PDF, one document per page
  Joined = "joined",
  // One PDF per document, in a zip
  Split = "split",
}

export enum StoragePath {
  Invoices = "invoices",
  Organizations = "organizations",
  SalaryCertificates = "salary-certificates",
  Payslips = "payslips",
}
