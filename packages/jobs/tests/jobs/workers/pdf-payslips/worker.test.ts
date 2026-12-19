import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { enLexiconI18n } from "@usenullish/nullish-assets/i18n";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionAmountMethod,
  CurrencyType,
  DbSchema,
  DefaultTemplateLanguage,
  DocumentType,
  PayslipContributionPayer,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import { type Jobs, PdfPayslipsOutput } from "@usenullish/nullish-schema/jobs";
import { withDbContext } from "../../../../src/_db";
import { formatTemplateAmount } from "../../../../src/jobs/workers/_utils/format";
import { PdfPayslipsWorker } from "../../../../src/jobs/workers/pdf-payslips/worker";
import {
  createBatch,
  createEmployee,
  createEmployeeBankRelation,
  createEmployment,
  createIndividualContributionAmount,
  createOrganization,
  createPayslip,
  createTemplate,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeIdByCode,
} from "../../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const individualContributions = DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema;

type Payload = Jobs["PdfPayslips"]["Payload"];

const toCurrencyAmount = ({ amount, code }: { amount: bigint; code: string }) =>
  formatTemplateAmount({
    locale: DefaultTemplateLanguage.EN,
    amount,
    currency: { code, decimals: 2, type: CurrencyType.FIAT },
  });

const toAmount = (amount: bigint) => toCurrencyAmount({ amount, code: "CHF" });

describe("PdfPayslipsWorker", () => {
  let organizationId: string;
  let batchId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    batchId = await createBatch({ db, organizationId });
  });

  const createEmployeeWithPayslip = async (
    payslip: Pick<Parameters<typeof createPayslip>[0], "currency" | "exchangeRate"> = {},
  ): Promise<{
    employeeId: string;
    employmentId: string;
    payslipId: string;
  }> => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId,
    });
    const payslipId = await createPayslip({
      db,
      organizationId,
      batchId,
      employmentId,
      positionId,
      ...payslip,
    });

    return { employeeId, employmentId, payslipId };
  };

  const createSalary = async ({
    payslipId,
    unitPrice,
  }: {
    payslipId: string;
    unitPrice: bigint;
  }): Promise<void> => {
    await db.insert(payslipLines).values({
      organizationId,
      payslipId,
      wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
      quantity: 1,
      unitPrice,
    });
  };

  const prepare = ({ payslipIds, ...rest }: Pick<Payload, "payslipIds"> & Partial<Payload>) =>
    withDbContext((dbContext) =>
      PdfPayslipsWorker.create({
        payload: {
          userId: TEST_USER_ID,
          batchId,
          template: { type: "default", language: DefaultTemplateLanguage.EN },
          output: PdfPayslipsOutput.Joined,
          payslipIds,
          ...rest,
        },
      }).prepare({ dbContext }),
    );

  const prepareDocuments = async (payload: Parameters<typeof prepare>[0]) => {
    const result = await prepare(payload);

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  test("returns one document with every payslip when joined", async () => {
    const first = await createEmployeeWithPayslip();
    const second = await createEmployeeWithPayslip();

    const { data } = await prepareDocuments({ payslipIds: [second.payslipId, first.payslipId] });

    expect(data.map(({ filename }) => filename)).toEqual([`${batchId}.pdf`]);
    expect(data[0]?.data.nullish.payslips).toHaveLength(2);
  });

  test("returns one document per payslip with its own file name when split", async () => {
    const first = await createEmployeeWithPayslip();
    const second = await createEmployeeWithPayslip();

    const { data } = await prepareDocuments({
      payslipIds: [second.payslipId, first.payslipId],
      output: PdfPayslipsOutput.Split,
    });

    expect(data.map(({ filename }) => filename)).toEqual([
      "2026-03-1-Muster-Hans.pdf",
      "2026-03-2-Muster-Hans.pdf",
    ]);
  });

  test("returns the lines, the deductions, the totals and the IBAN of the payslip", async () => {
    const { employeeId, employmentId, payslipId } = await createEmployeeWithPayslip();

    await db
      .update(payslips)
      .set({ bankRelationId: await createEmployeeBankRelation({ db, organizationId, employeeId }) })
      .where(eq(payslips.id, payslipId));
    await db.insert(payslipLines).values([
      {
        organizationId,
        payslipId,
        wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
        quantity: 1,
        unitPrice: 500_000n,
      },
      {
        organizationId,
        payslipId,
        wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "6000" }),
        quantity: 1,
        unitPrice: 10_000n,
      },
    ]);
    const individualContributionAmountId = await createIndividualContributionAmount({
      db,
      organizationId,
      employmentId,
    });
    await db.insert(individualContributions).values(
      [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER].map((payer) => ({
        organizationId,
        payslipId,
        individualContributionAmountId,
        payer,
        amountMethod: ContributionAmountMethod.MANUAL,
        amount: 25_000n,
      })),
    );

    const { data } = await prepareDocuments({ payslipIds: [payslipId] });
    const payslip = data[0]?.data.nullish.payslips[0];

    expect(payslip?.lines.map(({ amount }) => amount)).toEqual([toAmount(500_000n)]);
    expect(payslip?.deductions.map(({ amount }) => amount)).toEqual([toAmount(-25_000n)]);
    expect(payslip?.otherLines.map(({ amount }) => amount)).toEqual([toAmount(10_000n)]);
    expect(payslip).toMatchObject({
      status: PayslipStatus.DRAFT,
      gross: toAmount(500_000n),
      totalDeductions: toAmount(-25_000n),
      net: toAmount(475_000n),
      toPay: toAmount(485_000n),
    });
    expect(payslip?.employee.iban).toBe("CH93 0076 2011 6238 5295 7");
  });

  test("returns the lines and the totals of each payslip apart", async () => {
    const first = await createEmployeeWithPayslip();
    const second = await createEmployeeWithPayslip();
    await createSalary({ payslipId: first.payslipId, unitPrice: 500_000n });
    await createSalary({ payslipId: second.payslipId, unitPrice: 700_000n });

    const { data } = await prepareDocuments({ payslipIds: [first.payslipId, second.payslipId] });

    expect(
      data[0]?.data.nullish.payslips.map(({ gross, lines }) => ({
        gross,
        lines: lines.map(({ amount }) => amount),
      })),
    ).toEqual([
      { gross: toAmount(500_000n), lines: [toAmount(500_000n)] },
      { gross: toAmount(700_000n), lines: [toAmount(700_000n)] },
    ]);
  });

  test("returns the amounts of each payslip in its own currency", async () => {
    const chf = await createEmployeeWithPayslip();
    const eur = await createEmployeeWithPayslip({ currency: "EUR", exchangeRate: 0.93 });
    await createSalary({ payslipId: chf.payslipId, unitPrice: 500_000n });
    await createSalary({ payslipId: eur.payslipId, unitPrice: 400_000n });

    const { data } = await prepareDocuments({ payslipIds: [chf.payslipId, eur.payslipId] });

    expect(
      data[0]?.data.nullish.payslips.map(({ currency, gross }) => ({ currency, gross })),
    ).toEqual([
      { currency: "CHF", gross: toAmount(500_000n) },
      { currency: "EUR", gross: toCurrencyAmount({ amount: 400_000n, code: "EUR" }) },
    ]);
  });

  test("returns the two payslips of an employee in the month by date", async () => {
    const employeeId = await createEmployee({ db, organizationId });
    const employment = await createEmployment({ db, organizationId, employeeId });
    const secondHalfId = await createPayslip({
      db,
      organizationId,
      batchId,
      ...employment,
      startOn: new Date("2026-03-16"),
    });
    const firstHalfId = await createPayslip({
      db,
      organizationId,
      batchId,
      ...employment,
      endOn: new Date("2026-03-15"),
    });

    const { data } = await prepareDocuments({
      payslipIds: [secondHalfId, firstHalfId],
      output: PdfPayslipsOutput.Split,
    });

    expect(
      data.map(({ filename, data: { nullish } }) => ({
        filename,
        payslips: nullish.payslips.map(({ month, startOn }) => ({ month, startOn })),
      })),
    ).toEqual([
      {
        filename: "2026-03-1-Muster-Hans.pdf",
        payslips: [{ month: null, startOn: "03/01/2026" }],
      },
      {
        filename: "2026-03-2-Muster-Hans.pdf",
        payslips: [{ month: null, startOn: "03/16/2026" }],
      },
    ]);
  });

  test("returns a payslip without lines, contributions and bank account", async () => {
    const { payslipId } = await createEmployeeWithPayslip();

    const { data } = await prepareDocuments({ payslipIds: [payslipId] });
    const payslip = data[0]?.data.nullish.payslips[0];

    expect(payslip).toMatchObject({
      lines: [],
      deductions: [],
      otherLines: [],
      gross: toAmount(0n),
      toPay: toAmount(0n),
    });
    expect(payslip?.employee.iban).toBeNull();
  });

  test("returns the names in the language of the document", async () => {
    const { payslipId } = await createEmployeeWithPayslip();
    await createSalary({ payslipId, unitPrice: 500_000n });

    const { data } = await prepareDocuments({
      payslipIds: [payslipId],
      template: { type: "default", language: DefaultTemplateLanguage.DE },
    });
    const payslip = data[0]?.data.nullish.payslips[0];

    expect(payslip?.month).toBe("März 2026");
    expect(payslip?.lines.map(({ name }) => name)).toEqual(["Monatslohn"]);
  });

  test.each([
    { status: PayslipStatus.DRAFT, transitions: [] },
    { status: PayslipStatus.ISSUED, transitions: [PayslipStatus.ISSUED] },
    { status: PayslipStatus.PAID, transitions: [PayslipStatus.ISSUED, PayslipStatus.PAID] },
  ])("returns the status $status", async ({ status, transitions }) => {
    const { payslipId } = await createEmployeeWithPayslip();

    for (const transition of transitions) {
      await db.update(payslips).set({ status: transition }).where(eq(payslips.id, payslipId));
    }

    const { data } = await prepareDocuments({ payslipIds: [payslipId] });

    expect(data[0]?.data.nullish.payslips[0]?.status).toBe(status);
  });

  test.each(Object.values(DefaultTemplateLanguage))(
    "returns the template in %s",
    async (language) => {
      const { payslipId } = await createEmployeeWithPayslip();

      const { html } = await prepareDocuments({
        payslipIds: [payslipId],
        template: { type: "default", language },
      });

      expect(html).toContain(`<html lang="${language}"`);
      expect(html).toContain("nullish.payslips");
    },
  );

  describe("custom template", () => {
    const html = "<html><body>[[ nullish.organization.name ]]</body></html>";

    const createPayslipTemplate = (
      template: Partial<Omit<Parameters<typeof createTemplate>[0], "db">> = {},
    ): Promise<string> =>
      createTemplate({ db, organizationId, type: DocumentType.PAYSLIP, html, ...template });

    test("returns the HTML of the template content", async () => {
      const { payslipId } = await createEmployeeWithPayslip();
      const id = await createPayslipTemplate();

      const result = await prepareDocuments({
        payslipIds: [payslipId],
        template: { type: "custom", id },
      });

      expect(result.html).toBe(html);
    });

    test("returns the data in the language of the template content", async () => {
      const { payslipId } = await createEmployeeWithPayslip();
      await createSalary({ payslipId, unitPrice: 500_000n });
      const id = await createPayslipTemplate({ language: "de" });

      const { data } = await prepareDocuments({
        payslipIds: [payslipId],
        template: { type: "custom", id },
      });
      const payslip = data[0]?.data.nullish.payslips[0];

      expect(payslip?.month).toBe("März 2026");
      expect(payslip?.lines.map(({ name }) => name)).toEqual(["Monatslohn"]);
    });

    test("returns the names in English in a language without translations", async () => {
      const { payslipId } = await createEmployeeWithPayslip();
      await createSalary({ payslipId, unitPrice: 500_000n });
      const id = await createPayslipTemplate({ language: "es" });

      const { data } = await prepareDocuments({
        payslipIds: [payslipId],
        template: { type: "custom", id },
      });
      const payslip = data[0]?.data.nullish.payslips[0];

      expect(payslip?.month).toBe("marzo de 2026");
      expect(payslip?.lines.map(({ name }) => name)).toEqual([
        enLexiconI18n().payroll.wage_types["1000"],
      ]);
    });

    test("returns an error when the template content does not exist", async () => {
      const { payslipId } = await createEmployeeWithPayslip();
      const id = crypto.randomUUID();

      const result = await prepare({
        payslipIds: [payslipId],
        template: { type: "custom", id },
      });

      expect(result).toMatchObject({
        status: "error",
        err: { message: expect.stringContaining(`Template content (ID ${id}) not found`) },
      });
    });

    test("returns an error for a template of another organization", async () => {
      const { payslipId } = await createEmployeeWithPayslip();
      const id = await createPayslipTemplate({
        organizationId: await createOrganization({ db, withAddress: false }),
      });

      const result = await prepare({
        payslipIds: [payslipId],
        template: { type: "custom", id },
      });

      expect(result).toMatchObject({
        status: "error",
        err: {
          message: expect.stringContaining("does not belong to the organization"),
        },
      });
    });
  });

  test("returns an error for a payslip of another batch", async () => {
    const { payslipId } = await createEmployeeWithPayslip();
    const otherBatchId = await createBatch({
      db,
      organizationId,
      startOn: new Date("2026-04-01"),
      endOn: new Date("2026-04-30"),
    });

    const result = await prepare({ payslipIds: [payslipId], batchId: otherBatchId });

    expect(result).toMatchObject({
      status: "error",
      err: new Error(`Some payslips do not exist in the batch (ID ${otherBatchId})`),
    });
  });

  test("returns an error when one of the payslips does not exist", async () => {
    const { payslipId } = await createEmployeeWithPayslip();

    const { status } = await prepare({ payslipIds: [payslipId, crypto.randomUUID()] });

    expect(status).toBe("error");
  });

  test("returns an error to a user outside the organization", async () => {
    const { payslipId } = await createEmployeeWithPayslip();

    const { status } = await prepare({ payslipIds: [payslipId], userId: TEST_OTHER_USER_ID });

    expect(status).toBe("error");
  });
});
