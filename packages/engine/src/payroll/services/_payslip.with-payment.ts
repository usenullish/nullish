import { insertJournal } from "@usenullish/nullish-queries";
import { assertNonNullish, isNullish, type Option } from "@usenullish/nullish-common";
import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import {
  PayslipJournalEntryType,
  PayslipStatus,
  SystemAccountPurpose,
} from "@usenullish/nullish-schema/db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import { getBankRelation } from "../../core/_helpers/bank-relations";
import { getSystemAccounts } from "../../ledger/_helpers/accounts-system";
import { linkPayslipJournal } from "../_helpers/payslip-journal";
import { getPayslip, getPayslipAggregates, updatePayslip } from "../_helpers/payslips";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type JournalEntry = Records["Ledger"]["JournalEntries"]["Select"];
type SystemAccount = Records["Ledger"]["SystemAccounts"]["Select"];
type BankRelation = Records["Core"]["BankRelations"]["Select"];
type PayslipAggregates = Records["Payroll"]["PayslipAggregates"]["Select"];
type SystemAccountsByPurpose = Record<SystemAccountPurpose, Option<SystemAccount>>;

type SelectJournal = Composites["Journal"]["Select"];
type JournalInsert = Composites["Journal"]["Insert"];

type JournalInsertWithOrgId = {
  entry: JournalInsert["entry"] & { organizationId: Payslip["organizationId"] };
  postings: JournalInsert["postings"];
};

interface PayAccounts {
  payrollClearing: Pick<SystemAccount, "accountId">;
  bank: Pick<SystemAccount, "accountId">;
}

export type PayslipServiceArgs = DbUserContextArgs & {
  payslipId: Payslip["id"];
};

class PayslipNotIssuedError extends EngineError {}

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
    const { validOn, bankRelationId } =
      ServicesSchema.PayrollSchema.PayPayslipArgsSchema.parse(args);

    // 1. Get the payslips with a lock as we are about to update it's status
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

    // 3. Gather the amount of the payslip (through aggregates table), system account and the bank relation
    const { organizationId } = payslip;

    const [{ toPayAmount }, systemAccounts, bankRelation] = await Promise.all([
      getPayslipAggregates({ tx, payslipId: payslip.id }),
      getSystemAccounts({ tx, organizationId }),
      isNullish(bankRelationId)
        ? Promise.resolve(undefined)
        : getBankRelation({ tx, id: bankRelationId }),
    ]);

    // 4. Map and assert we've got a payroll clearing and bank accounts for resolving the payment
    const accounts = this.#assertAndMapPayData({
      systemAccounts,
      bankRelation,
      organizationId,
    });

    // 5. Prepare the journal
    const journal = this.#prepareJournal({
      payslip,
      toPayAmount,
      validOn: validOn ?? new Date(),
      accounts,
    });

    // 6. Create the journal and postings
    const {
      entry: { id: journalEntryId },
    } = await this.#createJournal({ tx, journal });

    // 7. Link the journal with the payslip
    await linkPayslipJournal({
      tx,
      organizationId,
      payslipId: payslip.id,
      journalEntryId,
      entryType: PayslipJournalEntryType.PAYMENT,
    });

    // 8. Update the payslips tatus to paid
    const paidPayslip = await this.#updatePayslipStatusToPaid({
      tx,
      payslipId: payslip.id,
    });

    return { payslip: paidPayslip, journalEntryId };
  }

  #assertAndMapPayData({
    systemAccounts: { payroll_clearing: payrollClearing, bank_account: bank },
    bankRelation,
    organizationId,
  }: {
    systemAccounts: SystemAccountsByPurpose;
    bankRelation: Option<BankRelation>;
  } & Pick<Payslip, "organizationId">): PayAccounts {
    assertNonNullish(
      payrollClearing,
      `Organization ${organizationId} has no payroll_clearing system account`,
    );

    assertNonNullish(bank, `Organization ${organizationId} has no bank_account system account`);

    return {
      payrollClearing,
      bank: { accountId: bankRelation?.accountId ?? bank.accountId },
    };
  }

  #prepareJournal({
    payslip: { organizationId, currency, exchangeRate },
    toPayAmount,
    validOn,
    accounts: { payrollClearing, bank },
  }: {
    payslip: Payslip;
    validOn: JournalEntry["validOn"];
    accounts: PayAccounts;
  } & Pick<PayslipAggregates, "toPayAmount">): JournalInsertWithOrgId {
    const posting = { description: null, currency, exchangeRate, vatRateId: null };
    const outgoing = toPayAmount > 0n;
    const value = outgoing ? toPayAmount : -toPayAmount;

    return {
      entry: { organizationId, validOn, reference: null },
      postings: [
        {
          ...posting,
          accountId: payrollClearing.accountId,
          debit: outgoing ? value : 0n,
          credit: outgoing ? 0n : value,
        },
        {
          ...posting,
          accountId: bank.accountId,
          debit: outgoing ? 0n : value,
          credit: outgoing ? value : 0n,
        },
      ],
    };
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
