import { insertJournal } from "@usenullish/nullish-queries";
import { DbUserContext, type Tx } from "@usenullish/nullish-db";
import {
  assertArrayEmpty,
  isArrayAtLeastOne,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import type { PostgresDbInstance } from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { getBatch } from "../draft-payslips/_helpers/payslips";
import {
  sumIndividualContributions,
  sumLines,
  sumOrganizationContributions,
  sumStatutoryAdminCosts,
  sumStatutoryContributions,
  sumToPay,
  issuePayslips,
} from "./_helpers/payslips";
import {
  type JournalInsertPosting,
  type SystemAccounts,
  insertRoundingDifferencePosting,
  linkIssueJournal,
  listSystemAccounts,
} from "./_helpers/journal";
import { getJournalBalanceInBaseCurrency } from "./_helpers/balance";
import { issueBatch } from "./_helpers/batch";
import { buildPayrollClearingPostings } from "./_helpers/pay-postings";
import { buildLinePostings } from "./_helpers/line-postings";
import { buildContributionPostings } from "./_helpers/contribution-postings";
import { refreshAccountBalances } from "../migrations/_helpers/reports";

type Batch = Records["Payroll"]["Batches"]["Select"];
type JournalEntry = Records["Ledger"]["JournalEntries"]["Select"];

export class IssuePayslipsWorker extends DbUserContext {
  readonly #db: PostgresDbInstance;
  readonly #batchId: Jobs["IssuePayslips"]["Payload"]["batchId"];

  private constructor({
    db,
    payload: { userId, batchId },
  }: {
    db: PostgresDbInstance;
    payload: Jobs["IssuePayslips"]["Payload"];
  }) {
    super({ db, userId });

    this.#db = db;
    this.#batchId = batchId;
  }

  static create(args: {
    db: PostgresDbInstance;
    payload: Jobs["IssuePayslips"]["Payload"];
  }): IssuePayslipsWorker {
    return new this(args);
  }

  issue(): Promise<Result<void>> {
    return tryCatch(async () => {
      await this._withAuth(async (tx) => {
        const batch = await getBatch({
          tx,
          id: this.#batchId,
          lock: "no key update",
        });

        // 1. Gather the sums of the payslips, system accounts and prepare the postings
        const [
          lines,
          statutoryContributions,
          organizationContributions,
          individualContributions,
          adminCosts,
          toPay,
          systemAccounts,
        ] = await Promise.all([
          sumLines({ tx, batchId: batch.id }),
          sumStatutoryContributions({ tx, batchId: batch.id }),
          sumOrganizationContributions({ tx, batchId: batch.id }),
          sumIndividualContributions({ tx, batchId: batch.id }),
          sumStatutoryAdminCosts({ tx, batchId: batch.id }),
          sumToPay({ tx, batchId: batch.id }),
          listSystemAccounts({ tx, organizationId: batch.organizationId }),
        ]);

        const linePostings = buildLinePostings({ lines });

        const contributionPostings = buildContributionPostings({
          statutoryContributions,
          organizationContributions,
          individualContributions,
          adminCosts,
          systemAccounts,
        });

        const paymentPostings = buildPayrollClearingPostings({
          toPay,
          systemAccounts,
        });

        const postings = [...linePostings, ...contributionPostings, ...paymentPostings].filter(
          ({ debit, credit }) => debit > 0n || credit > 0n,
        );

        // 2. If there is any postings, create the journal and the links
        if (isArrayAtLeastOne(postings)) {
          const { id: journalEntryId } = await this.#createJournal({
            tx,
            batch,
            postings,
            systemAccounts,
          });

          await linkIssueJournal({ tx, batch, journalEntryId });
        }

        // 2. Issue the payslips
        await issuePayslips({ tx, batchId: batch.id });

        // 3. Issue the batch
        await issueBatch({ tx, batchId: batch.id });
      });

      // Refresh the balances once the journal entry of the batch is committed
      await refreshAccountBalances({ db: this.#db });
    });
  }

  async #createJournal({
    tx,
    batch,
    postings,
    systemAccounts,
  }: {
    tx: Tx;
    batch: Batch;
    postings: [JournalInsertPosting, ...JournalInsertPosting[]];
    systemAccounts: SystemAccounts;
  }): Promise<JournalEntry> {
    // 1. Assert the postings in each currency is balanced.
    // We do this because we want to avoid creating a posting difference that
    // would actually hide a real issue.
    this.#assertBalancedPerCurrency({ postings });

    // 2. Create the journal and the postings
    const { entry } = await insertJournal({
      tx,
      values: {
        entry: { organizationId: batch.organizationId, validOn: batch.endOn, reference: null },
        postings,
      },
    });

    // 3. Converting the payslips in another currency to the base currency can leave a
    // difference of a few cents, booked as a rounding difference.
    //
    // That is why we query the balance of the journal accross currencies recalculated
    // on the base currency.
    const { balance, baseCurrency } = await getJournalBalanceInBaseCurrency({
      tx,
      journalEntryId: entry.id,
    });

    if (balance !== 0n) {
      await insertRoundingDifferencePosting({
        tx,
        entry,
        index: postings.length,
        systemAccounts,
        baseCurrency,
        balance,
      });
    }

    return entry;
  }

  // A journal can contain mixed currencies.
  // For example:
  // ┌──────────┬──────────────┬──────────┬─────────┬─────────┐
  // │ Employee │   Posting    │ Currency │  Debit  │ Credit  │
  // ├──────────┼──────────────┼──────────┼─────────┼─────────┤
  // │ Anna     │ 5000 salary  │ CHF      │ 6000.00 │         │
  // ├──────────┼──────────────┼──────────┼─────────┼─────────┤
  // │ Anna     │ 2271 AHV/ALV │ CHF      │         │ 384.00  │
  // ├──────────┼──────────────┼──────────┼─────────┼─────────┤
  // │ Anna     │ 1091 net     │ CHF      │         │ 5616.00 │
  // ├──────────┼──────────────┼──────────┼─────────┼─────────┤
  // │ Marco    │ 5000 salary  │ EUR      │ 6000.00 │         │
  // ├──────────┼──────────────┼──────────┼─────────┼─────────┤
  // │ Marco    │ 2271 AHV/ALV │ EUR      │         │ 384.00  │
  // ├──────────┼──────────────┼──────────┼─────────┼─────────┤
  // │ Marco    │ 1091 net     │ EUR      │         │ 5616.00 │
  // └──────────┴──────────────┴──────────┴─────────┴─────────┘
  #assertBalancedPerCurrency({ postings }: { postings: JournalInsertPosting[] }): void {
    const unbalancedCurrencies = [...Map.groupBy(postings, ({ currency }) => currency)]
      .filter(
        ([, samePostings]) =>
          samePostings.reduce((balance, { debit, credit }) => balance + debit - credit, 0n) !== 0n,
      )
      .map(([currency]) => currency);

    assertArrayEmpty(
      unbalancedCurrencies,
      `The postings do not balance in ${unbalancedCurrencies.join(", ")}`,
    );
  }
}
