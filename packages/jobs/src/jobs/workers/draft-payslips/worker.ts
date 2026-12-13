import { DbUserContext, type Tx } from "@usenullish/nullish-db";
import {
  assertArrayAtLeastOne,
  isArrayAtLeastOne,
  isNullish,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import {
  ContributionAmountMethod,
  ContributionPayer,
  EXCHANGE_RATE_ONE,
  PayslipContributionPayer,
  type PostgresDbInstance,
} from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import {
  type EmploymentToDraft,
  listBatchWages,
  listPayslipIndividualContributionAmounts,
  listPayslipStatutoryContributions,
  listPayslipWages,
  type PayslipIds,
  type PayslipStatutoryContribution,
  type PayslipWage,
  listEmploymentsToDraft,
} from "./_helpers/drafts";
import {
  getBatch,
  insertPayslipIndividualContributions,
  insertPayslipStatutoryContributions,
  insertPayslipLines,
  insertPayslips,
  type InsertPayslipIndividualContributionValues,
  type InsertPayslipStatutoryContributionValues,
  type InsertPayslipLineValues,
  type InsertPayslipValues,
} from "./_helpers/payslips";
import { countThirtyDays, unitPriceProRata } from "./_helpers/thirty-days";
import { getBaseCurrency } from "./_helpers/organization";
import {
  type RetireeExemptionContribution,
  splitRetireeExemptionContributions,
} from "./_helpers/retiree-exemption";
import { RetireeExemptionService } from "./_services/retiree-exemption.service";
import {
  type AnnualMaxSalaryContribution,
  splitAnnualMaxSalaryContributions,
} from "./_helpers/annual-max-salary";
import { AnnualMaxSalaryService } from "./_services/annual-max-salary.service";
import {
  type SmallSalaryContribution,
  splitSmallSalaryContributions,
} from "./_helpers/small-salary";
import { SmallSalaryService } from "./_services/small-salary.service";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];

export class DraftPayslipsWorker extends DbUserContext {
  readonly #batchId: Jobs["DraftPayslips"]["Payload"]["batchId"];
  readonly #exchangeRates: Jobs["DraftPayslips"]["Payload"]["exchangeRates"];

  private constructor({
    db,
    payload: { userId, batchId, exchangeRates },
  }: {
    db: PostgresDbInstance;
    payload: Jobs["DraftPayslips"]["Payload"];
  }) {
    super({ db, userId });

    this.#batchId = batchId;
    this.#exchangeRates = exchangeRates;
  }

  static create(args: {
    db: PostgresDbInstance;
    payload: Jobs["DraftPayslips"]["Payload"];
  }): DraftPayslipsWorker {
    return new this(args);
  }

  draft(): Promise<Result<void>> {
    return tryCatch(async () => {
      await this._withAuth(async (tx) => {
        const batch = await getBatch({ tx, id: this.#batchId, lock: "no key update" });

        const employments = await listEmploymentsToDraft({
          tx,
          organizationId: batch.organizationId,
          batch,
        });

        if (!isArrayAtLeastOne(employments)) {
          return;
        }

        await this.#createDrafts({ tx, batch, employments });
      });
    });
  }

  async #createDrafts({
    tx,
    batch,
    employments,
  }: {
    tx: Tx;
    batch: Batch;
    employments: [EmploymentToDraft, ...EmploymentToDraft[]];
  }): Promise<void> {
    // 1. Generate the payslips draft
    const drafts = await this.#buildDrafts({ tx, batch, employments });

    const payslips = await insertPayslips({ tx, values: drafts });

    // 2. Generate the lines for those drafted payslips
    const payslipIds = payslips.map(({ id }) => id);

    assertArrayAtLeastOne(payslipIds);

    const lines = await this.#buildLines({ tx, batch, payslipIds });

    // There is no lines when none of the batch's payslips have a wage covering its dates.
    // e.g. the employee was hired, but no salary has been set up.
    if (isArrayAtLeastOne(lines)) {
      await insertPayslipLines({ tx, values: lines });
    }

    // 3. Generate the individual contributions
    const individualContributions = await this.#buildIndividualContributions({
      tx,
      payslipIds,
    });

    if (isArrayAtLeastOne(individualContributions)) {
      await insertPayslipIndividualContributions({
        tx,
        values: individualContributions,
      });
    }

    // 4. Generate the statutory contributions
    const statutoryContributions = await this.#buildStatutoryContributions({
      tx,
      payslipIds,
    });

    if (isArrayAtLeastOne(statutoryContributions)) {
      await insertPayslipStatutoryContributions({
        tx,
        values: statutoryContributions,
      });
    }
  }

  async #buildDrafts({
    tx,
    batch,
    employments,
  }: {
    tx: Tx;
    batch: Batch;
    employments: [EmploymentToDraft, ...EmploymentToDraft[]];
  }): Promise<[InsertPayslipValues, ...InsertPayslipValues[]]> {
    const employmentIds = employments.map(({ employment: { id } }) => id);

    assertArrayAtLeastOne(employmentIds);

    const [wages, baseCurrency] = await Promise.all([
      listBatchWages({ tx, employmentIds, batch }),
      getBaseCurrency({ tx, organizationId: batch.organizationId }),
    ]);

    const wagesByEmployment = Map.groupBy(wages, ({ employmentId }) => employmentId);

    const drafts = employments.map((employment) =>
      this.#buildDraft({
        batch,
        employment,
        wages: wagesByEmployment.get(employment.employment.id) ?? [],
        baseCurrency,
      }),
    );

    assertArrayAtLeastOne(drafts);

    return drafts;
  }

  #buildDraft({
    batch,
    employment: {
      employment,
      positionId,
      bankRelationId,
      payslip: { startOn, endOn },
    },
    wages,
    baseCurrency,
  }: {
    batch: Batch;
    employment: EmploymentToDraft;
    wages: Wage[];
    baseCurrency: InsertPayslipValues["currency"];
  }): InsertPayslipValues {
    const { organizationId, id: batchId } = batch;
    const { id: employmentId } = employment;

    const { currency, exchangeRate } = this.#currency({ wages, baseCurrency });

    return {
      organizationId,
      batchId,
      employmentId,
      positionId,
      bankRelationId,
      startOn,
      endOn,
      currency,
      exchangeRate,
    };
  }

  #currency({
    wages,
    baseCurrency,
  }: {
    wages: Wage[];
    baseCurrency: InsertPayslipValues["currency"];
  }): Pick<InsertPayslipValues, "currency" | "exchangeRate"> {
    // Within a batch, the wages of an employee share one currency, e.g. Alice cannot have a wage in
    // euros and one in dollars. A currency change always starts on a new month. Without any wage,
    // the base currency of the organization is used.
    const [wage] = wages;
    const currency = wage?.currency ?? baseCurrency;

    if (currency === baseCurrency) {
      return { currency, exchangeRate: EXCHANGE_RATE_ONE };
    }

    const exchangeRate = this.#exchangeRates.find((rate) => rate.currency === currency);

    if (isNullish(exchangeRate)) {
      throw new Error(`No exchange rate for ${currency} in batch ${this.#batchId}`);
    }

    return exchangeRate;
  }

  async #buildLines({
    tx,
    batch,
    payslipIds,
  }: {
    tx: Tx;
    batch: Batch;
    payslipIds: PayslipIds;
  }): Promise<InsertPayslipLineValues[]> {
    // Technically we could avoid the query and reuse the wages loaded to build the payslips
    // at the previous steps but, this would require rewritting (duplicating) some shared logic
    // of the queries (overlaps, sharedDays, the ordering).
    const payslipWages = await listPayslipWages({ tx, payslipIds });

    const batchDays = countThirtyDays(batch);

    return payslipWages.map((payslipWage) => this.#buildLine({ payslipWage, batchDays }));
  }

  #buildLine({
    payslipWage: {
      payslipId,
      wage: { organizationId, wageTypeId, quantity, unitPrice },
      days,
    },
    batchDays,
  }: {
    payslipWage: PayslipWage;
    batchDays: number;
  }): InsertPayslipLineValues {
    return {
      organizationId,
      payslipId,
      wageTypeId,
      quantity,
      unitPrice: unitPriceProRata({ unitPrice, days: countThirtyDays(days), batchDays }),
    };
  }

  async #buildIndividualContributions({
    tx,
    payslipIds,
  }: {
    tx: Tx;
    payslipIds: PayslipIds;
  }): Promise<InsertPayslipIndividualContributionValues[]> {
    const payslipAmounts = await listPayslipIndividualContributionAmounts({
      tx,
      payslipIds,
    });

    const shares = payslipAmounts.flatMap(({ payslipId, contributionAmount }) =>
      this.#mapPayers(contributionAmount).map((payer) => ({
        payslipId,
        contributionAmount,
        payer,
      })),
    );

    // A contribution amount (e.g. the BVG) is always charged in full for the month, even with an
    // entry or exit during the month, because each pension fund handles it in its own way. If a fund
    // charges less, the payslip has to be corrected by hand. When the amount changes during the month,
    // the one valid on the last day of the payslip applies.
    // Swissdec ELM 6.0.1, Kap. 8.6.6.4 BVG-Beitrag
    const latest = Map.groupBy(
      shares,
      ({ payslipId, contributionAmount: { contribution, code }, payer }) =>
        `${payslipId}:${contribution}:${code ?? ""}:${payer}`,
    )
      .values()
      .map((candidates) =>
        candidates.reduce((last, share) =>
          share.contributionAmount.startOn > last.contributionAmount.startOn ? share : last,
        ),
      );

    return [...latest].map(({ payslipId, contributionAmount, payer }) => ({
      organizationId: contributionAmount.organizationId,
      payslipId,
      individualContributionAmountId: contributionAmount.id,
      payer,
      amountMethod: ContributionAmountMethod.CALCULATED,
    }));
  }

  async #buildStatutoryContributions({
    tx,
    payslipIds,
  }: {
    tx: Tx;
    payslipIds: PayslipIds;
  }): Promise<InsertPayslipStatutoryContributionValues[]> {
    const contributions = await listPayslipStatutoryContributions({
      tx,
      payslipIds,
    });

    // Note: a retiree with a waiver pays contributions, therefore included in withoutExemption as well
    const [withoutExemption, withExemption] = splitRetireeExemptionContributions({
      contributions,
    });

    const [withoutSmallSalaryLimit, withSmallSalaryLimit] = splitSmallSalaryContributions({
      contributions: withoutExemption,
    });

    const overLimit = await this.#applySmallSalaryLimit({
      tx,
      contributions: withSmallSalaryLimit,
    });

    const [withoutMax, withMax] = splitAnnualMaxSalaryContributions({
      contributions: [...withoutSmallSalaryLimit, ...overLimit],
    });

    const exempted = await this.#applyRetireeExemption({
      tx,
      contributions: withExemption,
    });

    const capped = await this.#applyAnnualMaxSalary({
      tx,
      contributions: withMax,
    });

    return [...withoutMax, ...exempted, ...capped].flatMap(
      ({ organizationId, payslip, rate, base }) =>
        this.#mapPayers(rate).map((payer) => ({
          organizationId,
          payslipId: payslip.id,
          statutoryContributionRateId: rate.id,
          payer,
          base,
        })),
    );
  }

  // By law (Kap. 8.1.5), someone who keeps working after reaching the reference age pays no AHV/IV/EO
  // on the first CHF 1,400 of their monthly salary, i.e. 16,800 a year. Without this step, the payslip
  // would charge AHV on the full salary and both the employee and the employer would pay too much.
  // Unless the employee waives the exemption for that year.
  async #applyRetireeExemption({
    tx,
    contributions,
  }: {
    tx: Tx;
    contributions: RetireeExemptionContribution[];
  }): Promise<PayslipStatutoryContribution[]> {
    const service = RetireeExemptionService.create();

    const exempted: PayslipStatutoryContribution[] = [];

    for (const { contribution, annualExemption } of contributions) {
      const { payslip, base: salary } = contribution;

      const { base } = await service.computeBaseAfterExemption({
        tx,
        payslipId: payslip.id,
        salary,
        annualExemption,
      });

      exempted.push({ ...contribution, base });
    }

    return exempted;
  }

  async #applySmallSalaryLimit({
    tx,
    contributions,
  }: {
    tx: Tx;
    contributions: SmallSalaryContribution[];
  }): Promise<PayslipStatutoryContribution[]> {
    const service = SmallSalaryService.create();

    const overLimit: PayslipStatutoryContribution[] = [];

    for (const { contribution, smallSalaryAnnualLimit } of contributions) {
      const {
        payslip,
        rate: { contribution: type },
        base,
      } = contribution;

      const result = await service.computeBaseOverLimit({
        tx,
        payslip,
        contribution: type,
        base,
        smallSalaryAnnualLimit,
      });

      if (result.type === "owed") {
        overLimit.push({ ...contribution, base: result.base });
      }
    }

    return overLimit;
  }

  async #applyAnnualMaxSalary({
    tx,
    contributions,
  }: {
    tx: Tx;
    contributions: AnnualMaxSalaryContribution[];
  }): Promise<PayslipStatutoryContribution[]> {
    const service = AnnualMaxSalaryService.create();

    const capped: PayslipStatutoryContribution[] = [];

    for (const { contribution, annualMaxSalary } of contributions) {
      const { payslip, base: salary } = contribution;

      const { base } = await service.computeBaseUpToMaxSalary({
        tx,
        payslip,
        salary,
        annualMaxSalary,
      });

      capped.push({ ...contribution, base });
    }

    return capped;
  }

  #mapPayers({ payer }: { payer: ContributionPayer }): PayslipContributionPayer[] {
    switch (payer) {
      case ContributionPayer.EMPLOYEE:
        return [PayslipContributionPayer.EMPLOYEE];
      case ContributionPayer.EMPLOYER:
        return [PayslipContributionPayer.EMPLOYER];
      case ContributionPayer.EMPLOYEE_AND_EMPLOYER:
        return [PayslipContributionPayer.EMPLOYEE, PayslipContributionPayer.EMPLOYER];
    }
  }
}
