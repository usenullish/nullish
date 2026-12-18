import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  ContributionAmountMethod,
  CurrencyType,
  DbSchema,
  DefaultTemplateLanguage,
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

const toAmount = (amount: bigint) =>
  formatTemplateAmount({
    locale: DefaultTemplateLanguage.EN,
    amount,
    currency: { code: "CHF", decimals: 2, type: CurrencyType.FIAT },
  });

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

  const createEmployeeWithPayslip = async (): Promise<{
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
    });

    return { employeeId, employmentId, payslipId };
  };

  const prepare = ({ payslipIds, ...rest }: Pick<Payload, "payslipIds"> & Partial<Payload>) =>
    withDbContext((dbContext) =>
      PdfPayslipsWorker.create({
        payload: {
          userId: TEST_USER_ID,
          batchId,
          language: DefaultTemplateLanguage.EN,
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

  test.each(Object.values(DefaultTemplateLanguage))(
    "returns the template in %s",
    async (language) => {
      const { payslipId } = await createEmployeeWithPayslip();

      const { html } = await prepareDocuments({ payslipIds: [payslipId], language });

      expect(html).toContain(`<html lang="${language}"`);
      expect(html).toContain("nullish.payslips");
    },
  );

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

  test("returns an error to a user outside the organization", async () => {
    const { payslipId } = await createEmployeeWithPayslip();

    const { status } = await prepare({ payslipIds: [payslipId], userId: TEST_OTHER_USER_ID });

    expect(status).toBe("error");
  });
});
