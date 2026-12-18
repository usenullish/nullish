import {
  type I18nLexicon,
  LexiconLanguagesSchema,
  loadLexiconLanguage,
} from "@usenullish/nullish-assets/i18n";
import { assertNonNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import type { DbAdminContext, Tx } from "@usenullish/nullish-db";
import { type Jobs, PdfSalaryCertificatesOutput } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import {
  PDF_SALARY_CERTIFICATES_TEMPLATES,
  type SalaryCertificateTemplateData,
} from "@usenullish/nullish-templates";
import { getCurrency } from "@usenullish/nullish-queries";
import { getOrganization, getBaseCurrency } from "@usenullish/nullish-queries";
import {
  listEmployees,
  listEmploymentEntryExits,
  listSalaryCertificates,
  listSalaryCertificateAttributes,
  listSalaryCertificateBoxes,
  listSalaryCertificateWageTypes,
} from "./_helpers/salary-certificates";
import {
  buildSalaryCertificatesTemplateData,
  type PrintableSalaryCertificates,
  type PrintableSalaryCertificate,
} from "./_data";

type Payload = Jobs["PdfSalaryCertificates"]["Payload"];
type SalaryCertificate = Records["Payroll"]["SalaryCertificates"]["Select"];
type Html = Records["Core"]["TemplateContents"]["Select"]["html"];

export interface SalaryCertificateDocument {
  filename: `${string}.pdf`;
  data: SalaryCertificateTemplateData;
}

export class PdfSalaryCertificatesWorker {
  readonly #payload: Payload;

  private constructor({ payload }: { payload: Payload }) {
    this.#payload = payload;
  }

  static create(args: { payload: Payload }): PdfSalaryCertificatesWorker {
    return new this(args);
  }

  prepare({
    dbContext,
  }: {
    dbContext: DbAdminContext;
  }): Promise<Result<{ html: Html; data: SalaryCertificateDocument[] }>> {
    return tryCatch(async () => {
      const certificates = await dbContext.execWithUser({
        userId: this.#payload.userId,
        fn: async (tx) => await this.#load(tx),
      });

      const lexicon = await loadLexiconLanguage({
        lang: LexiconLanguagesSchema.parse(this.#payload.language),
      });

      const data = this.#assemble({ ...certificates, lexicon });

      const html = this.#template();

      return { html, data };
    });
  }

  #template(): Html {
    return PDF_SALARY_CERTIFICATES_TEMPLATES[this.#payload.language];
  }

  #assemble({
    organization,
    currency,
    lexicon,
    certificates,
  }: PrintableSalaryCertificates & { lexicon: I18nLexicon }): SalaryCertificateDocument[] {
    const { language, output, year } = this.#payload;

    const toDocument = ({
      filename,
      certificates: documentCertificates,
    }: {
      filename: SalaryCertificateDocument["filename"];
      certificates: PrintableSalaryCertificate[];
    }): SalaryCertificateDocument => ({
      filename,
      data: buildSalaryCertificatesTemplateData({
        language,
        organization,
        currency,
        lexicon,
        certificates: documentCertificates,
      }),
    });

    if (output === PdfSalaryCertificatesOutput.Joined) {
      return [
        toDocument({
          filename: `${year}.pdf`,
          certificates,
        }),
      ];
    }

    return certificates.map((certificate) => {
      const {
        employee: { number, lastName, firstName },
      } = certificate;

      return toDocument({
        filename: `${year}-${number}-${lastName}-${firstName}.pdf`,
        certificates: [certificate],
      });
    });
  }

  async #load(tx: Tx): Promise<PrintableSalaryCertificates> {
    const { organizationId, year, employeeIds } = this.#payload;

    const organization = await getOrganization({ tx, id: organizationId });

    const baseCurrency = await getBaseCurrency({ tx, organizationId });
    const currency = await getCurrency({ tx, code: baseCurrency });

    const certificates = await listSalaryCertificates({
      tx,
      organizationId,
      year,
      employeeIds,
    });

    if (certificates.length !== employeeIds.length) {
      throw new Error(`Some employees have no salary certificate of ${year} in the organization`);
    }

    const salaryCertificateIds = certificates.map(({ id }) => id);

    const [attributes, boxes, wageTypes, employees, entryExits] = await Promise.all([
      listSalaryCertificateAttributes({ tx, salaryCertificateIds }),
      listSalaryCertificateBoxes({ tx, salaryCertificateIds }),
      listSalaryCertificateWageTypes({ tx, salaryCertificateIds }),
      // TODO: duplicates engine/src/payroll/_helpers/payslip-summaries.ts
      listEmployees({ tx, employeeIds }),
      listEmploymentEntryExits({ tx, year, employeeIds }),
    ]);

    const toPrintable = (certificate: SalaryCertificate): PrintableSalaryCertificate => {
      const employee = employees.find(({ id }) => id === certificate.employeeId);

      assertNonNullish(employee, `The employee (ID ${certificate.employeeId}) was not found.`);

      const entryExit = entryExits.find(({ employeeId }) => employeeId === employee.id);

      assertNonNullish(entryExit, `The employee (ID ${employee.id}) has no employment in ${year}.`);

      return {
        certificate,
        attributes:
          attributes.find(({ salaryCertificateId }) => salaryCertificateId === certificate.id) ??
          null,
        employee,
        entryExit,
        boxes: boxes.filter(({ salaryCertificateId }) => salaryCertificateId === certificate.id),
        wageTypes: wageTypes.filter(
          ({ salaryCertificateId }) => salaryCertificateId === certificate.id,
        ),
      };
    };

    return { organization, currency, certificates: certificates.map(toPrintable) };
  }
}
