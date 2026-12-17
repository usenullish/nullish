import type { DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import de from "../../documents/pdf-invoices/de.html" with { type: "text" };
import en from "../../documents/pdf-invoices/en.html" with { type: "text" };
import fr from "../../documents/pdf-invoices/fr.html" with { type: "text" };
import it from "../../documents/pdf-invoices/it.html" with { type: "text" };
import salaryCertificateDe from "../../documents/pdf-salary-certificates/de.html" with { type: "text" };
import salaryCertificateEn from "../../documents/pdf-salary-certificates/en.html" with { type: "text" };
import salaryCertificateFr from "../../documents/pdf-salary-certificates/fr.html" with { type: "text" };
import salaryCertificateIt from "../../documents/pdf-salary-certificates/it.html" with { type: "text" };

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
