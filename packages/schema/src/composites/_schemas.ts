import * as JournalSchema from "./schemas/journal";
import * as JournalSummariesSchema from "./schemas/journal-summaries";
import * as ClientSummariesSchema from "./schemas/client-summaries";
import * as InvoiceSummariesSchema from "./schemas/invoice-summaries";
import * as LineSummariesSchema from "./schemas/line-summaries";
import * as BankRelationSummariesSchema from "./schemas/bank-relation-summaries";
import * as MovementSummariesSchema from "./schemas/movement-summaries";
import * as VatMethodSummariesSchema from "./schemas/vat-method-summaries";
import * as DatasetSummariesSchema from "./schemas/dataset-summaries";
import * as ChatSchema from "./schemas/chat";
import * as MessageSummariesSchema from "./schemas/message-summaries";
import * as SubscriptionSummariesSchema from "./schemas/subscription-summaries";
import * as CustomPlansSchema from "./schemas/custom-plans";
import * as ContributionRateSummariesSchema from "./schemas/contribution-rate-summaries";
import * as WageTypeSummariesSchema from "./schemas/wage-type-summaries";
import * as EmployeeSummariesSchema from "./schemas/employee-summaries";
import * as PayslipSummariesSchema from "./schemas/payslip-summaries";
import * as PayslipLineContributionSummariesSchema from "./schemas/payslip-line-contribution-summaries";
import * as InsuranceSummariesSchema from "./schemas/insurance-summaries";
import * as BatchSummariesSchema from "./schemas/batch-summaries";
import * as WageTypesSchema from "./schemas/wage-types";
import * as EmploymentPositionSchema from "./schemas/employment-position";
import * as SalaryCertificateSummariesSchema from "./schemas/salary-certificate-summaries";

const CompositesSchema = {
  JournalSchema,
  JournalSummariesSchema,
  ClientSummariesSchema,
  InvoiceSummariesSchema,
  LineSummariesSchema,
  BankRelationSummariesSchema,
  MovementSummariesSchema,
  VatMethodSummariesSchema,
  DatasetSummariesSchema,
  ChatSchema,
  MessageSummariesSchema,
  SubscriptionSummariesSchema,
  CustomPlansSchema,
  ContributionRateSummariesSchema,
  WageTypeSummariesSchema,
  EmployeeSummariesSchema,
  PayslipSummariesSchema,
  PayslipLineContributionSummariesSchema,
  InsuranceSummariesSchema,
  BatchSummariesSchema,
  WageTypesSchema,
  EmploymentPositionSchema,
  SalaryCertificateSummariesSchema,
};

export { CompositesSchema };
