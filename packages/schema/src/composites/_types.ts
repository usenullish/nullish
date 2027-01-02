import type { CompositesSchema } from "./_schemas";
import type { z } from "zod";

interface Composites {
  Journal: {
    Select: z.infer<typeof CompositesSchema.JournalSchema.SelectJournalSchema>;
    Insert: z.infer<typeof CompositesSchema.JournalSchema.InsertJournalSchema>;
    Update: z.infer<typeof CompositesSchema.JournalSchema.UpdateJournalSchema>;
    Filter: z.infer<typeof CompositesSchema.JournalSchema.FilterJournalSchema>;
  };
  JournalSummaries: {
    Select: z.infer<typeof CompositesSchema.JournalSummariesSchema.SelectJournalSummariesSchema>;
    Filter: z.infer<typeof CompositesSchema.JournalSummariesSchema.FilterJournalSummariesSchema>;
  };
  ClientSummaries: {
    Select: z.infer<typeof CompositesSchema.ClientSummariesSchema.SelectClientSummariesSchema>;
  };
  InvoiceSummaries: {
    Select: z.infer<typeof CompositesSchema.InvoiceSummariesSchema.SelectInvoiceSummariesSchema>;
    Amounts: z.infer<typeof CompositesSchema.InvoiceSummariesSchema.InvoiceAmountsSchema>;
    Filter: z.infer<typeof CompositesSchema.InvoiceSummariesSchema.FilterInvoiceSummariesSchema>;
  };
  LineSummaries: {
    Select: z.infer<typeof CompositesSchema.LineSummariesSchema.SelectLineSummariesSchema>;
    Filter: z.infer<typeof CompositesSchema.LineSummariesSchema.FilterLineSummariesSchema>;
  };
  BankRelationSummaries: {
    Select: z.infer<
      typeof CompositesSchema.BankRelationSummariesSchema.SelectBankRelationSummariesSchema
    >;
  };
  MovementSummaries: {
    Select: z.infer<typeof CompositesSchema.MovementSummariesSchema.SelectMovementSummariesSchema>;
    Filter: z.infer<typeof CompositesSchema.MovementSummariesSchema.FilterMovementSummariesSchema>;
  };
  VatMethodSummaries: {
    Select: z.infer<
      typeof CompositesSchema.VatMethodSummariesSchema.SelectVatMethodSummariesSchema
    >;
  };
  SubscriptionSummaries: {
    Select: z.infer<
      typeof CompositesSchema.SubscriptionSummariesSchema.SelectSubscriptionSummariesSchema
    >;
  };
  CustomPlans: {
    Select: z.infer<typeof CompositesSchema.CustomPlansSchema.SelectCustomPlansSchema>;
  };
  ContributionRateSummaries: {
    Select: z.infer<
      typeof CompositesSchema.ContributionRateSummariesSchema.SelectContributionRateSummariesSchema
    >;
    Filter: z.infer<
      typeof CompositesSchema.ContributionRateSummariesSchema.FilterContributionRateSummariesSchema
    >;
  };
  EmployeeSummaries: {
    Select: z.infer<typeof CompositesSchema.EmployeeSummariesSchema.SelectEmployeeSummariesSchema>;
    Filter: z.infer<typeof CompositesSchema.EmployeeSummariesSchema.FilterEmployeeSummariesSchema>;
  };
  PayslipSummaries: {
    Select: z.infer<typeof CompositesSchema.PayslipSummariesSchema.SelectPayslipSummariesSchema>;
  };
  InsuranceSummaries: {
    Select: z.infer<
      typeof CompositesSchema.InsuranceSummariesSchema.SelectInsuranceSummariesSchema
    >;
    Filter: z.infer<
      typeof CompositesSchema.InsuranceSummariesSchema.FilterInsuranceSummariesSchema
    >;
  };
  BatchSummaries: {
    Select: z.infer<typeof CompositesSchema.BatchSummariesSchema.SelectBatchSummariesSchema>;
    Filter: z.infer<typeof CompositesSchema.BatchSummariesSchema.FilterBatchSummariesSchema>;
  };
  PayslipLineContributionSummaries: {
    Select: z.infer<
      typeof CompositesSchema.PayslipLineContributionSummariesSchema.SelectPayslipLineContributionSummariesSchema
    >;
    Filter: z.infer<
      typeof CompositesSchema.PayslipLineContributionSummariesSchema.FilterPayslipLineContributionSummariesSchema
    >;
  };
  WageTypeSummaries: {
    Select: z.infer<typeof CompositesSchema.WageTypeSummariesSchema.SelectWageTypeSummariesSchema>;
    Filter: z.infer<typeof CompositesSchema.WageTypeSummariesSchema.FilterWageTypeSummariesSchema>;
  };
  WageTypes: {
    Select: z.infer<typeof CompositesSchema.WageTypesSchema.SelectWageTypesSchema>;
    Insert: z.infer<typeof CompositesSchema.WageTypesSchema.InsertWageTypesSchema>;
    Update: z.infer<typeof CompositesSchema.WageTypesSchema.UpdateWageTypesSchema>;
  };
  EmploymentPosition: {
    Select: z.infer<
      typeof CompositesSchema.EmploymentPositionSchema.SelectEmploymentPositionSchema
    >;
    Insert: z.infer<
      typeof CompositesSchema.EmploymentPositionSchema.InsertEmploymentPositionSchema
    >;
  };
  SalaryCertificateSummaries: {
    Select: z.infer<
      typeof CompositesSchema.SalaryCertificateSummariesSchema.SelectSalaryCertificateSummariesSchema
    >;
  };
  DatasetSummaries: {
    Select: z.infer<typeof CompositesSchema.DatasetSummariesSchema.SelectDatasetSummariesSchema>;
    Filter: z.infer<typeof CompositesSchema.DatasetSummariesSchema.FilterDatasetSummariesSchema>;
  };
  Chat: {
    Select: z.infer<typeof CompositesSchema.ChatSchema.SelectChatSchema>;
  };
  MessageSummaries: {
    Select: z.infer<typeof CompositesSchema.MessageSummariesSchema.SelectMessageSummariesSchema>;
    Filter: z.infer<typeof CompositesSchema.MessageSummariesSchema.FilterMessageSummariesSchema>;
  };
}

export type { Composites };
