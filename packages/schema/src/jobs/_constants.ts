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

// TODO: refactor common enum PdfOutput
export enum PdfSalaryCertificatesOutput {
  // One PDF, one certificate per page
  Joined = "joined",
  // One PDF per certificate, in a zip
  Split = "split",
}

export enum PdfPayslipsOutput {
  // One PDF, one payslip per page
  Joined = "joined",
  // One PDF per payslip, in a zip
  Split = "split",
}

export enum StoragePath {
  Invoices = "invoices",
  Organizations = "organizations",
  SalaryCertificates = "salary-certificates",
  Payslips = "payslips",
}
