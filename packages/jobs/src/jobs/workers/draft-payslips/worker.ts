import { DbUserContext, type Tx } from "@usenullish/nullish-db";
import {
  assertArrayAtLeastOne,
  assertNonNullish,
  isArrayAtLeastOne,
  isNullish,
  nonNullish,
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
  listBatchIndividualContributionAmounts,
  listBatchWages,
  listEmploymentsToDraft,
} from "./_helpers/drafts";
import {
  getBatch,
  insertPayslipIndividualContributions,
  insertPayslipLines,
  insertPayslips,
  type InsertPayslipIndividualContributionValues,
  type InsertPayslipLineValues,
  type InsertPayslipValues,
} from "./_helpers/payslips";
import { countThirtyDays, unitPriceProRata } from "./_helpers/thirty-days";
import { overlap } from "./_helpers/ranges";
import { getBaseCurrency } from "./_helpers/organization";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];
type IndividualContributionAmount = Records["Payroll"]["IndividualContributionAmounts"]["Select"];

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
    const employmentIds = employments.map(({ employment: { id } }) => id);

    assertArrayAtLeastOne(employmentIds);

    const [wages, individualContributionAmounts, baseCurrency] = await Promise.all([
      listBatchWages({ tx, employmentIds, batch }),
      listBatchIndividualContributionAmounts({ tx, employmentIds, batch }),
      getBaseCurrency({ tx, organizationId: batch.organizationId }),
    ]);

    const wagesByEmployment = Map.groupBy(wages, ({ employmentId }) => employmentId);
    const individualContributionAmountsByEmployment = Map.groupBy(
      individualContributionAmounts,
      ({ employmentId }) => employmentId,
    );

    const drafts = employments.map((employment) =>
      this.#buildDraft({
        batch,
        employment,
        wages: wagesByEmployment.get(employment.employment.id) ?? [],
        baseCurrency,
      }),
    );

    assertArrayAtLeastOne(drafts);

    const payslips = await insertPayslips({ tx, values: drafts });

    const lines = payslips.flatMap((payslip) =>
      this.#buildLines({
        batch,
        payslip,
        wages: wagesByEmployment.get(payslip.employmentId) ?? [],
      }),
    );

    if (isArrayAtLeastOne(lines)) {
      await insertPayslipLines({ tx, values: lines });
    }

    const individualContributions = payslips.flatMap((payslip) =>
      this.#buildIndividualContributions({
        payslip,
        amounts: individualContributionAmountsByEmployment.get(payslip.employmentId) ?? [],
      }),
    );

    if (isArrayAtLeastOne(individualContributions)) {
      await insertPayslipIndividualContributions({ tx, values: individualContributions });
    }
  }

  #buildDraft({
    batch,
    employment: { employment, positionId, bankRelationId },
    wages,
    baseCurrency,
  }: {
    batch: Batch;
    employment: EmploymentToDraft;
    wages: Wage[];
    baseCurrency: InsertPayslipValues["currency"];
  }): InsertPayslipValues {
    // The payslip runs over the days of the month the employee works. E.g. for March:
    // - works all month: 1 to 31 March
    // - starts on 15 March: 15 to 31 March
    // - leaves on 10 March: 1 to 10 March
    const range = overlap({ range: batch, other: employment });

    assertNonNullish(range);

    const { startOn, endOn } = range;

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

  #buildLines({
    batch,
    payslip,
    wages,
  }: {
    batch: Batch;
    payslip: Payslip;
    wages: Wage[];
  }): InsertPayslipLineValues[] {
    const batchDays = countThirtyDays(batch);

    return (
      wages
        // Only the wages during the payslip. E.g. an employee starting on 15 March gets a payslip from
        // 15 to 31 March, a wage entered from 1 to 10 March is left out.
        //
        // Unlike the positions, the database does not require a wage to lie within its employment,
        // because a wage usually has no end and setting the exit of an employment would then have to
        // cut its wages too.
        .flatMap((wage) => {
          // The days of the payslip the wage is paid for. E.g. on a payslip from 1 to 31 March with a
          // raise on 20 March, the old salary is paid from 1 to 19 March and the new one from 20 to
          // 31 March. A wage outside the payslip has no days and gives no line.
          const range = overlap({ range: payslip, other: wage });

          return isNullish(range)
            ? []
            : [
                {
                  organizationId: batch.organizationId,
                  payslipId: payslip.id,
                  wageTypeId: wage.wageTypeId,
                  quantity: wage.quantity,
                  unitPrice: unitPriceProRata({
                    unitPrice: wage.unitPrice,
                    days: countThirtyDays(range),
                    batchDays,
                  }),
                },
              ];
        })
    );
  }

  #buildIndividualContributions({
    payslip,
    amounts,
  }: {
    payslip: Payslip;
    amounts: IndividualContributionAmount[];
  }): InsertPayslipIndividualContributionValues[] {
    // Only the amounts valid on at least one day of the payslip. E.g. an employee leaving on 10 March
    // gets a payslip from 1 to 10 March, an amount starting on 15 March is left out.
    const shares = amounts
      .filter((amount) => nonNullish(overlap({ range: payslip, other: amount })))
      .flatMap((amount) => this.#mapPayers(amount).map((payer) => ({ amount, payer })));

    // The full monthly amount, never cut by days: the BVG leaves an entry or exit during the month
    // to the regulations of each pension fund, and Swissdec only divides the yearly contribution by
    // 12. A fund that prorates is followed with a manual correction (BVG-Korrektur). When the amount
    // changes during the month, the one valid at the end of the payslip applies, like the position.
    // Swissdec ELM 6.0.1, Kap. 8.6.6.4 BVG-Beitrag
    const latest = Map.groupBy(
      shares,
      ({ amount: { contribution, code }, payer }) => `${contribution}:${code ?? ""}:${payer}`,
    )
      .values()
      .map((candidates) =>
        candidates.reduce((last, share) =>
          share.amount.startOn > last.amount.startOn ? share : last,
        ),
      );

    return [...latest].map(({ amount, payer }) => ({
      organizationId: payslip.organizationId,
      payslipId: payslip.id,
      individualContributionAmountId: amount.id,
      payer,
      amountMethod: ContributionAmountMethod.CALCULATED,
    }));
  }

  #mapPayers({ payer }: Pick<IndividualContributionAmount, "payer">): PayslipContributionPayer[] {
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
