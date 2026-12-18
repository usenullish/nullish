import type { JobsSchema } from "./_schemas";
import type { z } from "zod";
import type { ScheduledJobState, TriggerJobs } from "./_trigger";

interface Jobs {
  PdfInvoices: {
    Payload: z.infer<typeof JobsSchema.PdfInvoicesSchema.PdfInvoicePayloadSchema>;
    Template: z.infer<typeof JobsSchema.PdfInvoicesSchema.PdfInvoiceTemplateSchema>;
    Result: z.infer<typeof JobsSchema.PdfInvoicesSchema.PdfInvoiceResultSchema>;
    State: z.infer<typeof JobsSchema.PdfInvoicesSchema.PdfInvoiceJobStateSchema>;
  };
  Migrations: {
    Payload: z.infer<typeof JobsSchema.MigrationsSchema.MigrationPayloadSchema>;
    Result: z.infer<typeof JobsSchema.MigrationsSchema.MigrationResultSchema>;
    State: z.infer<typeof JobsSchema.MigrationsSchema.MigrationJobStateSchema>;
  };
  DraftPayslips: {
    Payload: z.infer<typeof JobsSchema.DraftPayslipsSchema.DraftPayslipsPayloadSchema>;
    Result: z.infer<typeof JobsSchema.DraftPayslipsSchema.DraftPayslipsResultSchema>;
    State: z.infer<typeof JobsSchema.DraftPayslipsSchema.DraftPayslipsJobStateSchema>;
  };
  IssuePayslips: {
    Payload: z.infer<typeof JobsSchema.IssuePayslipsSchema.IssuePayslipsPayloadSchema>;
    Result: z.infer<typeof JobsSchema.IssuePayslipsSchema.IssuePayslipsResultSchema>;
    State: z.infer<typeof JobsSchema.IssuePayslipsSchema.IssuePayslipsJobStateSchema>;
  };
  PayPayslips: {
    Payload: z.infer<typeof JobsSchema.PayPayslipsSchema.PayPayslipsPayloadSchema>;
    Result: z.infer<typeof JobsSchema.PayPayslipsSchema.PayPayslipsResultSchema>;
    State: z.infer<typeof JobsSchema.PayPayslipsSchema.PayPayslipsJobStateSchema>;
  };
  IssueSalaryCertificates: {
    Payload: z.infer<
      typeof JobsSchema.IssueSalaryCertificatesSchema.IssueSalaryCertificatesPayloadSchema
    >;
    Result: z.infer<
      typeof JobsSchema.IssueSalaryCertificatesSchema.IssueSalaryCertificatesResultSchema
    >;
    State: z.infer<
      typeof JobsSchema.IssueSalaryCertificatesSchema.IssueSalaryCertificatesJobStateSchema
    >;
  };
  PdfSalaryCertificates: {
    Payload: z.infer<
      typeof JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesPayloadSchema
    >;
    Result: z.infer<
      typeof JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesResultSchema
    >;
    State: z.infer<
      typeof JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesJobStateSchema
    >;
  };
  PdfPayslips: {
    Payload: z.infer<typeof JobsSchema.PdfPayslipsSchema.PdfPayslipsPayloadSchema>;
    Result: z.infer<typeof JobsSchema.PdfPayslipsSchema.PdfPayslipsResultSchema>;
    State: z.infer<typeof JobsSchema.PdfPayslipsSchema.PdfPayslipsJobStateSchema>;
  };
  PdfCleanup: {
    Payload: z.infer<typeof JobsSchema.PdfCleanupSchema.PdfCleanupPayloadSchema>;
    Result: z.infer<typeof JobsSchema.PdfCleanupSchema.PdfCleanupResultSchema>;
  };
  Mails: {
    Payload: z.infer<typeof JobsSchema.MailsSchema.MailPayloadSchema>;
    SubscriptionTrialReminderPayload: z.infer<
      typeof JobsSchema.MailsSchema.SubscriptionTrialReminderMailPayloadSchema
    >;
    Result: z.infer<typeof JobsSchema.MailsSchema.MailResultSchema>;
  };
  Exports: {
    Payload: z.infer<typeof JobsSchema.ExportsSchema.ExportPayloadSchema>;
    Result: z.infer<typeof JobsSchema.ExportsSchema.ExportResultSchema>;
    State: z.infer<typeof JobsSchema.ExportsSchema.ExportJobStateSchema>;
  };
  Common: {
    ScheduledJobs: z.infer<typeof JobsSchema.CommonSchema.ScheduledJobSchema>;
    ScheduledJobState: ScheduledJobState;
  };
}

export type { Jobs, TriggerJobs };
