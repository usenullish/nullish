import type { ServicesSchema } from "./_schemas";
import type { z } from "zod";

interface Services {
  Invoices: {
    Pay: {
      Args: z.infer<typeof ServicesSchema.InvoicesSchema.PayInvoiceArgsSchema>;
    };
    Copy: {
      Args: z.infer<typeof ServicesSchema.InvoicesSchema.CopyInvoiceArgsSchema>;
    };
    Void: {
      Args: z.infer<typeof ServicesSchema.InvoicesSchema.VoidInvoiceArgsSchema>;
    };
    Uncollectible: {
      Args: z.infer<typeof ServicesSchema.InvoicesSchema.UncollectibleInvoiceArgsSchema>;
    };
    GeneratePdf: {
      Args: z.infer<typeof ServicesSchema.InvoicesSchema.GeneratePdfInvoiceArgsSchema>;
    };
    PdfJobState: {
      Args: z.infer<typeof ServicesSchema.InvoicesSchema.PdfInvoiceJobStateArgsSchema>;
      Result: z.infer<typeof ServicesSchema.InvoicesSchema.PdfInvoiceJobStateResultSchema>;
    };
    PdfStream: {
      Args: z.infer<typeof ServicesSchema.InvoicesSchema.PdfInvoiceStreamArgsSchema>;
      Result: z.infer<typeof ServicesSchema.InvoicesSchema.PdfInvoiceStreamResultSchema>;
    };
  };
  Camt: {
    Document: z.infer<typeof ServicesSchema.CamtSchema.Camt053DocumentSchema>;
    Statement: z.infer<typeof ServicesSchema.CamtSchema.CamtStatementSchema>;
    Movement: z.infer<typeof ServicesSchema.CamtSchema.CamtMovementSchema>;
    MovementDedupe: z.input<typeof ServicesSchema.CamtSchema.CamtMovementDedupeSchema>;
  };
  Banking: {
    ImportStatements: {
      Args: z.infer<typeof ServicesSchema.BankingSchema.ImportStatementsArgsSchema>;
      Result: z.infer<typeof ServicesSchema.BankingSchema.ImportStatementsResultSchema>;
    };
    PreviewStatements: {
      Args: z.infer<typeof ServicesSchema.BankingSchema.PreviewStatementsArgsSchema>;
      Result: z.infer<typeof ServicesSchema.BankingSchema.PreviewStatementsResultSchema>;
    };
    ReconcileMovement: {
      Args: z.infer<typeof ServicesSchema.BankingSchema.ReconcileMovementArgsSchema>;
    };
  };
  Migration: {
    Upload: {
      Args: z.infer<typeof ServicesSchema.MigrationSchema.UploadArgsSchema>;
    };
    Replace: {
      Args: z.infer<typeof ServicesSchema.MigrationSchema.ReplaceArgsSchema>;
    };
    UploadDataset: {
      Args: z.infer<typeof ServicesSchema.MigrationSchema.UploadDatasetArgsSchema>;
      Result: z.infer<typeof ServicesSchema.MigrationSchema.UploadDatasetResultSchema>;
    };
  };
  Exports: {
    JobState: {
      Args: z.infer<typeof ServicesSchema.ExportsSchema.ExportJobStateArgsSchema>;
      Result: z.infer<typeof ServicesSchema.ExportsSchema.ExportJobStateResultSchema>;
    };
    Stream: {
      Args: z.infer<typeof ServicesSchema.ExportsSchema.ExportStreamArgsSchema>;
      Result: z.infer<typeof ServicesSchema.ExportsSchema.ExportStreamResultSchema>;
    };
  };
  Payroll: {
    DraftPayslips: {
      Result: z.infer<typeof ServicesSchema.PayrollSchema.DraftPayslipsResultSchema>;
    };
    UpdateInsurances: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.UpdateInsurancesArgsSchema>;
      Result: z.infer<typeof ServicesSchema.PayrollSchema.UpdateInsurancesResultSchema>;
    };
    PayPayslip: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.PayPayslipArgsSchema>;
    };
    PayPayslips: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.PayPayslipsArgsSchema>;
    };
    CarryOverPayslips: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.CarryOverPayslipsArgsSchema>;
    };
    IssueSalaryCertificates: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.IssueSalaryCertificatesArgsSchema>;
    };
    GeneratePdfSalaryCertificates: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.GeneratePdfSalaryCertificatesArgsSchema>;
    };
    PdfSalaryCertificatesStream: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.PdfSalaryCertificatesStreamArgsSchema>;
      Result: z.infer<typeof ServicesSchema.PayrollSchema.PdfSalaryCertificatesStreamResultSchema>;
    };
    GeneratePdfPayslips: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.GeneratePdfPayslipsArgsSchema>;
    };
    PdfPayslipsStream: {
      Args: z.infer<typeof ServicesSchema.PayrollSchema.PdfPayslipsStreamArgsSchema>;
      Result: z.infer<typeof ServicesSchema.PayrollSchema.PdfPayslipsStreamResultSchema>;
    };
  };
  Chat: {
    ChatRequestInput: z.infer<typeof ServicesSchema.ChatSchema.ChatRequestInputSchema>;
    ChatInput: z.infer<typeof ServicesSchema.ChatSchema.ChatInputSchema>;
  };
}

export type { Services };
