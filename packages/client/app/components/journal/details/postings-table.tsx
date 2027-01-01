import type { Api } from "@usenullish/nullish-schema/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { postingLines } from "~/components/journal/_posting-lines";
import { PostingLineActions } from "~/components/journal/details/posting-line-actions";
import type { JournalEntry } from "~/components/journal/form/_journal-lines";
import { PostingLineCells } from "~/components/journal/posting-line-cells";
import { useOptionalAccounts } from "~/context/contexts/accounts.context";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PostingsTable = ({
  journalEntry,
  vatRates,
}: {
  journalEntry: JournalEntry;
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
}) => {
  const { i18n } = useI18n();
  const accounts = new Map((useOptionalAccounts() ?? []).map((account) => [account.id, account]));

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{i18n.core.label.debit}</TableHead>
          <TableHead>{i18n.core.label.credit}</TableHead>
          <TableHead className="xl:w-1/2">{i18n.core.label.description}</TableHead>
          <TableHead className="text-right">{i18n.core.label.amount}</TableHead>
          <TableHead>{i18n.journal.label.vat_rate}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {postingLines(journalEntry).map((postingLine) => {
          const {
            line,
            line: { debit, credit },
          } = postingLine;

          const codes = vatRates
            .filter(({ id }) => id === debit?.vatRateId || id === credit?.vatRateId)
            .map(({ code }) => code);

          return (
            <TableRow key={debit?.id ?? credit?.id}>
              <PostingLineCells postingLine={postingLine} accounts={accounts} />
              <TableCell>{codes.join(", ")}</TableCell>
              <TableCell className="w-px">
                <PostingLineActions line={line} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
