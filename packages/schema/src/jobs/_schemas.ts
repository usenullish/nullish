import * as PdfInvoicesSchema from "./schemas/pdf-invoices";
import * as CommonSchema from "./schemas/common";
import * as TemplateSchema from "./schemas/_template";
import * as MigrationsSchema from "./schemas/migrations";
import * as PdfCleanupSchema from "./schemas/pdf-cleanup";
import * as MailsSchema from "./schemas/mails";
import * as ExportsSchema from "./schemas/exports";
import * as DraftPayslipsSchema from "./schemas/draft-payslips";
import * as IssuePayslipsSchema from "./schemas/issue-payslips";
import * as PayPayslipsSchema from "./schemas/pay-payslips";
import * as IssueSalaryCertificatesSchema from "./schemas/issue-salary-certificates";
import * as PdfSalaryCertificatesSchema from "./schemas/pdf-salary-certificates";
import * as PdfPayslipsSchema from "./schemas/pdf-payslips";

const JobsSchema = {
  PdfInvoicesSchema,
  MigrationsSchema,
  PdfCleanupSchema,
  MailsSchema,
  ExportsSchema,
  DraftPayslipsSchema,
  IssuePayslipsSchema,
  PayPayslipsSchema,
  IssueSalaryCertificatesSchema,
  PdfSalaryCertificatesSchema,
  PdfPayslipsSchema,
  CommonSchema,
  TemplateSchema,
};

export { JobsSchema };
