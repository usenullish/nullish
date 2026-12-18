import type { DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import de from "../../documents/invoices/de.html" with { type: "text" };
import en from "../../documents/invoices/en.html" with { type: "text" };
import fr from "../../documents/invoices/fr.html" with { type: "text" };
import it from "../../documents/invoices/it.html" with { type: "text" };
import payslipDe from "../../documents/payslips/de.html" with { type: "text" };
import payslipEn from "../../documents/payslips/en.html" with { type: "text" };
import payslipFr from "../../documents/payslips/fr.html" with { type: "text" };
import payslipIt from "../../documents/payslips/it.html" with { type: "text" };
import salaryCertificateDe from "../../documents/salary-certificates/de.html" with { type: "text" };
import salaryCertificateEn from "../../documents/salary-certificates/en.html" with { type: "text" };
import salaryCertificateFr from "../../documents/salary-certificates/fr.html" with { type: "text" };
import salaryCertificateIt from "../../documents/salary-certificates/it.html" with { type: "text" };

export const PDF_INVOICES_TEMPLATES = { de, en, fr, it } as unknown as Record<
  DefaultTemplateLanguage,
  string
>;

export const PDF_SALARY_CERTIFICATES_TEMPLATES = {
  de: salaryCertificateDe,
  en: salaryCertificateEn,
  fr: salaryCertificateFr,
  it: salaryCertificateIt,
} as unknown as Record<DefaultTemplateLanguage, string>;

export const PDF_PAYSLIPS_TEMPLATES = {
  de: payslipDe,
  en: payslipEn,
  fr: payslipFr,
  it: payslipIt,
} as unknown as Record<DefaultTemplateLanguage, string>;
