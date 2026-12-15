import { WageTypeKind } from "@usenullish/nullish-schema/db";
import type { JournalInsertPosting } from "./journal";
import type { sumLines } from "./payslips";
import { buildPosting } from "./_postings";

type LineSum = Awaited<ReturnType<typeof sumLines>>[number];

// An earning is booked as a debit and a deduction as a credit.
// e.g. a monthly salary of 6000.00 debits account 5000
// 300.00 for the private use of a company car is a deduction, i.e. a credit on 5891.
//
// Note: buildPosting books a negative amount as a credit, therefore -line.amount.
export const buildLinePostings = ({ lines }: { lines: LineSum[] }): JournalInsertPosting[] =>
  lines.map(({ kind, ...line }) =>
    buildPosting({
      ...line,
      amount: kind === WageTypeKind.EARNING ? line.amount : -line.amount,
    }),
  );
