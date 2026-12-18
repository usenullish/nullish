import {
  type I18nLexicon,
  LexiconLanguagesSchema,
  loadLexiconLanguage,
} from "@usenullish/nullish-assets/i18n";
import {
  assertArrayAtLeastOne,
  assertNonNullish,
  nonNullish,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import type { DbAdminContext, Tx } from "@usenullish/nullish-db";
import {
  getOrganization,
  listCurrencies,
  listEmployees,
  listPayslipAggregates,
  listPayslipsByIds,
} from "@usenullish/nullish-queries";
import { type Jobs, PdfPayslipsOutput } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { PDF_PAYSLIPS_TEMPLATES, type PayslipTemplateData } from "@usenullish/nullish-templates";
import {
  listEmployeeBankRelations,
  listEmployeeContributions,
  listEmployments,
  listPayslipLines,
  listWageTypes,
} from "./_helpers/payslips";
import {
  buildPayslipsTemplateData,
  type PrintablePayslip,
  type PrintablePayslips,
  type PrintablePayslipLine,
} from "./_data";

type Payload = Jobs["PdfPayslips"]["Payload"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];
type PayslipLine = Records["Payroll"]["PayslipLines"]["Select"];
type Html = Records["Core"]["TemplateContents"]["Select"]["html"];

export interface PayslipDocument {
  filename: `${string}.pdf`;
  data: PayslipTemplateData;
}

export class PdfPayslipsWorker {
  readonly #payload: Payload;

  private constructor({ payload }: { payload: Payload }) {
    this.#payload = payload;
  }

  static create(args: { payload: Payload }): PdfPayslipsWorker {
    return new this(args);
  }

  prepare({
    dbContext,
  }: {
    dbContext: DbAdminContext;
  }): Promise<Result<{ html: Html; data: PayslipDocument[] }>> {
    return tryCatch(async () => {
      const payslips = await dbContext.execWithUser({
        userId: this.#payload.userId,
        fn: async (tx) => await this.#load(tx),
      });

      const lexicon = await loadLexiconLanguage({
        lang: LexiconLanguagesSchema.parse(this.#payload.language),
      });

      const data = this.#assemble({ ...payslips, lexicon });

      const html = this.#template();

      return { html, data };
    });
  }

  // TODO: user can override the templates
  #template(): Html {
    return PDF_PAYSLIPS_TEMPLATES[this.#payload.language];
  }

  #assemble({
    organization,
    lexicon,
    payslips,
  }: PrintablePayslips & { lexicon: I18nLexicon }): PayslipDocument[] {
    const { language, output, batchId } = this.#payload;

    const toDocument = ({
      filename,
      payslips: documentPayslips,
    }: {
      filename: PayslipDocument["filename"];
      payslips: PrintablePayslip[];
    }): PayslipDocument => ({
      filename,
      data: buildPayslipsTemplateData({
        language,
        organization,
        lexicon,
        payslips: documentPayslips,
      }),
    });

    const sortedPayslips = payslips.toSorted(
      (a, b) =>
        a.employee.number - b.employee.number ||
        a.payslip.startOn.getTime() - b.payslip.startOn.getTime(),
    );

    if (output === PdfPayslipsOutput.Joined) {
      return [
        toDocument({
          filename: `${batchId}.pdf`,
          payslips: sortedPayslips,
        }),
      ];
    }

    return sortedPayslips.map((payslip, index) => {
      const {
        payslip: { startOn },
        employee: { lastName, firstName },
      } = payslip;

      const month = startOn.toISOString().slice(0, 7);

      return toDocument({
        // Numbered because an employee can have several payslips in a month
        filename: `${month}-${index + 1}-${lastName}-${firstName}.pdf`,
        payslips: [payslip],
      });
    });
  }

  async #load(tx: Tx): Promise<PrintablePayslips> {
    const { batchId, payslipIds } = this.#payload;

    assertArrayAtLeastOne(payslipIds);

    const payslips = await listPayslipsByIds({ tx, batchId, ids: payslipIds });

    const [first] = payslips;

    if (first === undefined || payslips.length !== payslipIds.length) {
      throw new Error(`Some payslips do not exist in the batch (ID ${batchId})`);
    }

    const organization = await getOrganization({ tx, id: first.organizationId });

    const currencyCodes = payslips.map(({ currency }) => currency);

    assertArrayAtLeastOne(currencyCodes);

    const [aggregates, lines, contributions, employments, bankRelations, currencies] =
      await Promise.all([
        listPayslipAggregates({ tx, payslipIds }),
        listPayslipLines({ tx, payslipIds }),
        listEmployeeContributions({ tx, payslipIds }),
        listEmployments({ tx, employmentIds: payslips.map(({ employmentId }) => employmentId) }),
        listEmployeeBankRelations({
          tx,
          bankRelationIds: payslips
            .map(({ bankRelationId }) => bankRelationId)
            .filter((id) => nonNullish(id)),
        }),
        listCurrencies({ tx, codes: currencyCodes }),
      ]);

    const [employees, wageTypes] = await Promise.all([
      listEmployees({ tx, employeeIds: employments.map(({ employeeId }) => employeeId) }),
      listWageTypes({ tx, wageTypeIds: lines.map(({ wageTypeId }) => wageTypeId) }),
    ]);

    const toPrintableLine = (line: PayslipLine): PrintablePayslipLine => {
      const wageType = wageTypes.find(({ id }) => id === line.wageTypeId);

      assertNonNullish(wageType, `The wage type (ID ${line.wageTypeId}) was not found.`);

      return { line, wageType };
    };

    const toPrintable = (payslip: Payslip): PrintablePayslip => {
      const payslipAggregates = aggregates.find(({ payslipId }) => payslipId === payslip.id);

      assertNonNullish(payslipAggregates, `The payslip (ID ${payslip.id}) has no aggregates.`);

      const employment = employments.find(({ id }) => id === payslip.employmentId);
      const employee = employees.find(({ id }) => id === employment?.employeeId);

      assertNonNullish(employee, `The employee of the payslip (ID ${payslip.id}) was not found.`);

      const currency = currencies.find(({ code }) => code === payslip.currency);

      assertNonNullish(currency, `The currency (code ${payslip.currency}) was not found.`);

      return {
        payslip,
        aggregates: payslipAggregates,
        employee,
        bankRelation: bankRelations.find(({ id }) => id === payslip.bankRelationId) ?? null,
        currency,
        lines: lines.filter(({ payslipId }) => payslipId === payslip.id).map(toPrintableLine),
        contributions: contributions.filter(({ payslipId }) => payslipId === payslip.id),
      };
    };

    return { organization, payslips: payslips.map(toPrintable) };
  }
}
