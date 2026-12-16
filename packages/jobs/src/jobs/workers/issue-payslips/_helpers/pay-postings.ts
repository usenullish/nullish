import { SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import { type JournalInsertPosting, type SystemAccounts, systemAccountId } from "./journal";
import type { ToPaySum } from "./payslips";
import { buildPosting } from "./_postings";

export const buildPayrollClearingPostings = ({
  toPay,
  systemAccounts,
}: {
  toPay: ToPaySum[];
  systemAccounts: SystemAccounts;
}): JournalInsertPosting[] => {
  const accountId = systemAccountId({
    systemAccounts,
    purpose: SystemAccountPurpose.PAYROLL_CLEARING,
  });

  return toPay.map((sum) => buildPosting({ ...sum, accountId, amount: -sum.amount }));
};
