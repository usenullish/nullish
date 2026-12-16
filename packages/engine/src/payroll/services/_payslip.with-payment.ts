import { insertJournal } from "@usenullish/nullish-queries";
import {
  assertNonNullish,
  createTokenSchema,
  divideAndRoundToNearest,
  isNullish,
  type Nullable,
  type Option,
} from "@usenullish/nullish-common";
import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import {
  EXCHANGE_RATE_DECIMALS,
  EXCHANGE_RATE_ONE,
  PayslipJournalEntryType,
  PayslipStatus,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import { getAccountingSetting } from "../../core/_helpers/accounting-settings";
import { getBankRelation } from "../../core/_helpers/bank-relations";
import { getCurrency } from "../../core/_helpers/currencies";
import { getSystemAccounts } from "../../ledger/_helpers/accounts-system";
import { linkPayslipJournal } from "../_helpers/payslip-journal";
import { getPayslip, getPayslipAggregates, updatePayslip } from "../_helpers/payslips";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type JournalEntry = Records["Ledger"]["JournalEntries"]["Select"];
type SystemAccount = Records["Ledger"]["SystemAccounts"]["Select"];
type BankRelation = Records["Core"]["BankRelations"]["Select"];
type PayslipAggregates = Records["Payroll"]["PayslipAggregates"]["Select"];
type AccountingSettings = Records["Core"]["AccountingSettings"]["Select"];
type SystemAccountsByPurpose = Record<SystemAccountPurpose, Option<SystemAccount>>;

type SelectJournal = Composites["Journal"]["Select"];
type JournalInsert = Composites["Journal"]["Insert"];
type JournalInsertPosting = JournalInsert["postings"][number];

type Payment = Services["Payroll"]["PayPayslip"]["Args"];

type JournalInsertWithOrgId = {
  entry: JournalInsert["entry"] & { organizationId: Payslip["organizationId"] };
  postings: JournalInsert["postings"];
};

interface PayData {
  toPayAmount: PayslipAggregates["toPayAmount"];
  accounts: {
    payrollClearing: Pick<SystemAccount, "accountId">;
    bank: Pick<SystemAccount, "accountId">;
    exchangeRate: {
      losses: Pick<SystemAccount, "accountId">;
      gain: Pick<SystemAccount, "accountId">;
    };
  };
  accounting: { baseCurrency: string; decimalsShift: number };
}

interface PreparePaymentPostingsArgs {
  payslip: Payslip;
  payment: Payment;
  payData: PayData;
}

export type PayslipServiceArgs = DbUserContextArgs & {
  payslipId: Payslip["id"];
};

class PayslipNotIssuedError extends EngineError {}
class PayslipPayCurrencyMismatchError extends EngineError {}
class PayslipPayExchangeRateMismatchError extends EngineError {}

export abstract class PayslipWithPaymentService extends ServiceContext {
  readonly #payslipId: Payslip["id"];

  protected constructor({ payslipId, ...rest }: PayslipServiceArgs) {
    super(rest);

    this.#payslipId = payslipId;
  }

  protected async _pay({
    tx,
    ...args
  }: Services["Payroll"]["PayPayslip"]["Args"] & { tx: Tx }): Promise<{
    payslip: Payslip;
    journalEntryId: JournalEntry["id"];
  }> {
    const payment = ServicesSchema.PayrollSchema.PayPayslipArgsSchema.parse(args);

    // 1. Get the payslips with a lock as we are about to update its status
    const payslip = await getPayslip({
      tx,
      id: this.#payslipId,
      lock: "no key update",
    });

    // 2. Assert its issued
    if (payslip.status !== PayslipStatus.ISSUED) {
      throw new PayslipNotIssuedError(
        `Payslip ${payslip.id} is ${payslip.status} and cannot be paid`,
      );
    }

    // 3. The currency of the payment must match the payslip
    this.#assertCurrency({ payslip, payment });

    // 4. Gather the amount of the payslip (through aggregates table), system account, the bank relation and the accounting settings
    const { organizationId } = payslip;
    const { validOn, bankRelationId } = payment;

    const [{ toPayAmount }, systemAccounts, bankRelation, accountingSetting, currency] =
      await Promise.all([
        getPayslipAggregates({ tx, payslipId: payslip.id }),
        getSystemAccounts({ tx, organizationId }),
        isNullish(bankRelationId)
          ? Promise.resolve(undefined)
          : getBankRelation({ tx, id: bankRelationId }),
        getAccountingSetting({ tx, organizationId }),
        getCurrency({ tx, code: payslip.currency }),
      ]);

    const baseCurrency = await getCurrency({
      tx,
      code: accountingSetting.baseCurrency,
    });

    // 5. Assert the exchange rate is one if the payment is in the base currency
    this.#assertExchangeRate({ payment, baseCurrency: accountingSetting.baseCurrency });

    // 6. Assert and map the pay data: amount to pay, system accounts, bank account and accounting settings
    const payData = this.#assertAndMapPayData({
      systemAccounts,
      bankRelation,
      organizationId,
      toPayAmount,
      accountingSetting,
      decimalsShift: baseCurrency.decimals - currency.decimals,
    });

    // 7. Prepare the journal
    const journal = this.#prepareJournal({
      payslip,
      payment,
      payData,
      validOn: validOn ?? new Date(),
    });

    // 8. Create the journal and postings
    const {
      entry: { id: journalEntryId },
    } = await this.#createJournal({ tx, journal });

    // 9. Link the journal with the payslip
    await linkPayslipJournal({
      tx,
      organizationId,
      payslipId: payslip.id,
      journalEntryId,
      entryType: PayslipJournalEntryType.PAYMENT,
    });

    // 10. Update the payslips tatus to paid
    const paidPayslip = await this.#updatePayslipStatusToPaid({
      tx,
      payslipId: payslip.id,
    });

    return { payslip: paidPayslip, journalEntryId };
  }

  #assertCurrency({
    payslip: { currency: payslipCurrency },
    payment: { currency: paymentCurrency },
  }: {
    payslip: Payslip;
    payment: Payment;
  }) {
    if (paymentCurrency !== payslipCurrency) {
      throw new PayslipPayCurrencyMismatchError(
        `Payment currency (${paymentCurrency}) must match payslip currency (${payslipCurrency})`,
      );
    }
  }

  #assertExchangeRate({
    payment: { currency: paymentCurrency, exchangeRate: paymentExchangeRate },
    baseCurrency,
  }: {
    payment: Payment;
    baseCurrency: PayData["accounting"]["baseCurrency"];
  }) {
    if (paymentCurrency === baseCurrency && paymentExchangeRate !== EXCHANGE_RATE_ONE) {
      throw new PayslipPayExchangeRateMismatchError(
        `Payment currency (${paymentCurrency}) matches the organization's base currency (${baseCurrency}) but exchangeRate is ${paymentExchangeRate}, expected 1`,
      );
    }
  }

  #assertAndMapPayData({
    systemAccounts: {
      payroll_clearing: payrollClearing,
      bank_account: bank,
      exchange_rate_losses: exchangeRateLosses,
      exchange_rate_gains: exchangeRateGains,
    },
    bankRelation,
    organizationId,
    toPayAmount,
    accountingSetting: { baseCurrency },
    decimalsShift,
  }: {
    systemAccounts: SystemAccountsByPurpose;
    bankRelation: Option<BankRelation>;
    accountingSetting: AccountingSettings;
    decimalsShift: PayData["accounting"]["decimalsShift"];
    toPayAmount: PayData["toPayAmount"];
  } & Pick<Payslip, "organizationId">): PayData {
    assertNonNullish(
      payrollClearing,
      `Organization ${organizationId} has no payroll_clearing system account`,
    );

    assertNonNullish(bank, `Organization ${organizationId} has no bank_account system account`);

    assertNonNullish(
      exchangeRateLosses,
      `Organization ${organizationId} has no exchange_rate_losses system account`,
    );

    assertNonNullish(
      exchangeRateGains,
      `Organization ${organizationId} has no exchange_rate_gains system account`,
    );

    return {
      toPayAmount,
      accounts: {
        payrollClearing,
        bank: { accountId: bankRelation?.accountId ?? bank.accountId },
        exchangeRate: { losses: exchangeRateLosses, gain: exchangeRateGains },
      },
      accounting: { baseCurrency, decimalsShift },
    };
  }

  #prepareJournal({
    validOn,
    ...rest
  }: PreparePaymentPostingsArgs & {
    validOn: JournalEntry["validOn"];
  }): JournalInsertWithOrgId {
    const {
      payslip: { organizationId },
    } = rest;

    return {
      entry: { organizationId, validOn, reference: null },
      postings: this.#preparePaymentPostings(rest),
    };
  }

  #preparePaymentPostings({
    payslip,
    payment,
    payData,
  }: PreparePaymentPostingsArgs): JournalInsertPosting[] {
    const { currency: payslipCurrency, exchangeRate: payslipExchangeRate } = payslip;
    const { currency: paymentCurrency, exchangeRate: paymentExchangeRate } = payment;

    const {
      toPayAmount,
      accounts: { payrollClearing, bank },
    } = payData;

    // The clearing account is settled at the rate of the payslip, the one it was booked with when
    // issued, and the bank at the rate of the payment.
    const payrollClearingPosting = this.#buildPosting({
      accountId: payrollClearing.accountId,
      amount: toPayAmount,
      currency: payslipCurrency,
      exchangeRate: payslipExchangeRate,
    });

    const bankPosting = this.#buildPosting({
      accountId: bank.accountId,
      amount: -toPayAmount,
      currency: paymentCurrency,
      exchangeRate: paymentExchangeRate,
    });

    const exchangeRateDifferencePosting =
      payslipExchangeRate === EXCHANGE_RATE_ONE && paymentExchangeRate === EXCHANGE_RATE_ONE
        ? null
        : this.#prepareExchangeRateDifferencePosting({
            payslip,
            payment,
            payData,
          });

    return [
      payrollClearingPosting,
      bankPosting,
      ...(isNullish(exchangeRateDifferencePosting) ? [] : [exchangeRateDifferencePosting]),
    ];
  }

  // A salary paid at a higher rate than the one of its payslip costs more in the base currency: a
  // loss. Paid at a lower rate, a gain.
  #prepareExchangeRateDifferencePosting({
    payslip: { exchangeRate: payslipExchangeRate },
    payment: { exchangeRate: paymentExchangeRate },
    payData: {
      toPayAmount,
      accounts: {
        exchangeRate: { losses, gain },
      },
      accounting: { baseCurrency, decimalsShift },
    },
  }: PreparePaymentPostingsArgs): Nullable<JournalInsertPosting> {
    const toPayAtPaymentRate = this.#toBaseAmount({
      amount: toPayAmount,
      exchangeRate: paymentExchangeRate,
      decimalsShift,
    });

    const toPayAtPayslipRate = this.#toBaseAmount({
      amount: toPayAmount,
      exchangeRate: payslipExchangeRate,
      decimalsShift,
    });

    const exchangeRateDifference = toPayAtPaymentRate - toPayAtPayslipRate;

    if (exchangeRateDifference === 0n) {
      return null;
    }

    return this.#buildPosting({
      accountId: exchangeRateDifference > 0n ? losses.accountId : gain.accountId,
      amount: exchangeRateDifference,
      currency: baseCurrency,
      exchangeRate: EXCHANGE_RATE_ONE,
    });
  }

  #buildPosting({
    amount,
    ...posting
  }: Pick<JournalInsertPosting, "accountId" | "currency" | "exchangeRate"> & {
    amount: bigint;
  }): JournalInsertPosting {
    return {
      ...posting,
      description: null,
      vatRateId: null,
      debit: amount > 0n ? amount : 0n,
      credit: amount < 0n ? -amount : 0n,
    };
  }

  // TODO: To refactor, copied from InvoiceWithPaymentService
  #toBaseAmount({
    amount,
    exchangeRate,
    decimalsShift,
  }: {
    amount: bigint;
    exchangeRate: number;
    decimalsShift: PayData["accounting"]["decimalsShift"];
  }): bigint {
    // Rounded half away from zero like ROUND in the balance trigger, which divideAndRoundToNearest
    // only does for positive values. A payslip can have a negative amount to pay.
    if (amount < 0n) {
      return -this.#toBaseAmount({ amount: -amount, exchangeRate, decimalsShift });
    }

    const EXCHANGE_RATE_SCALE = 10n ** BigInt(EXCHANGE_RATE_DECIMALS);

    const value = amount * this.#scaleExchangeRate(exchangeRate);

    if (decimalsShift < 0) {
      return divideAndRoundToNearest({
        value,
        divisor: EXCHANGE_RATE_SCALE * 10n ** BigInt(-decimalsShift),
      });
    }

    return divideAndRoundToNearest({
      value: value * 10n ** BigInt(decimalsShift),
      divisor: EXCHANGE_RATE_SCALE,
    });
  }

  // TODO: To refactor, copied from InvoiceWithPaymentService
  #scaleExchangeRate(rate: number): bigint {
    const exchangeRateSchema = createTokenSchema({
      decimals: EXCHANGE_RATE_DECIMALS,
    });
    return exchangeRateSchema.parse(rate.toFixed(EXCHANGE_RATE_DECIMALS));
  }

  async #createJournal({
    journal,
    tx,
  }: {
    journal: JournalInsertWithOrgId;
    tx: Tx;
  }): Promise<SelectJournal> {
    return await insertJournal({
      tx,
      values: journal,
    });
  }

  async #updatePayslipStatusToPaid({
    tx,
    payslipId,
  }: {
    tx: Tx;
    payslipId: Payslip["id"];
  }): Promise<Payslip> {
    return await updatePayslip({
      tx,
      id: payslipId,
      values: { status: PayslipStatus.PAID },
    });
  }
}
