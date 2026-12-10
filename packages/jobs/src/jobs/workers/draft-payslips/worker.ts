import { DbUserContext, type Tx } from "@usenullish/nullish-db";
import {
  assertArrayAtLeastOne,
  isArrayAtLeastOne,
  isNullish,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import { EXCHANGE_RATE_ONE, type PostgresDbInstance } from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { type EmploymentToDraft, listBatchWages, listEmploymentsToDraft } from "./_helpers/drafts";
import {
  getBatch,
  insertPayslipLines,
  insertPayslips,
  type InsertPayslipLineValues,
  type InsertPayslipValues,
} from "./_helpers/payslips";
import { countThirtyDays, unitPriceProRata } from "./_helpers/thirty-days";
import { payslipDates, wageDates } from "./_helpers/dates";
import { getBaseCurrency } from "./_helpers/organization";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];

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
    const { startOn, endOn } = payslipDates({ batch, employment });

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
        .filter(
          (wage) =>
            wage.startOn <= payslip.endOn && (wage.endOn === null || wage.endOn >= payslip.startOn),
        )
        .map((wage) => ({
          organizationId: batch.organizationId,
          payslipId: payslip.id,
          wageTypeId: wage.wageTypeId,
          quantity: wage.quantity,
          unitPrice: unitPriceProRata({
            unitPrice: wage.unitPrice,
            days: countThirtyDays(wageDates({ payslip, wage })),
            batchDays,
          }),
        }))
    );
  }
}
