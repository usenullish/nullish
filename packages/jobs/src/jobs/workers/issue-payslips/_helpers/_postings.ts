import type { JournalInsertPosting } from "./journal";

export const buildPosting = ({
  amount,
  ...posting
}: Pick<JournalInsertPosting, "accountId" | "currency" | "exchangeRate"> & {
  amount: bigint;
}): JournalInsertPosting => ({
  ...posting,
  debit: amount > 0n ? amount : 0n,
  credit: amount < 0n ? -amount : 0n,
});
