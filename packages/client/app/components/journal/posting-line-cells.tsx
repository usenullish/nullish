import { cn } from "cn";
import { nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Badge } from "~/ui/components/badge";
import { TableCell } from "~/ui/components/table";
import { TruncatedText } from "~/components/core/truncated-text";
import type { PostingLine } from "~/components/journal/_posting-lines";
import type { Posting } from "~/components/journal/form/_journal-lines";
import { PostingAccount } from "~/components/journal/posting-account";
import { PostingAmount } from "~/components/journal/posting-amount";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { JOURNAL_POSTING_SIDES } from "~/context/form/_journal.form";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PostingLineCells = ({
  postingLine: {
    line,
    line: { debit, credit },
    vat,
  },
  accounts,
  truncate = false,
}: {
  postingLine: PostingLine;
  accounts: Map<Posting["accountId"], Api["Accounts"]["Client"]["Account"]>;
  truncate?: boolean;
}) => {
  const { i18n } = useI18n();
  const accountingSettings = useOptionalAccountingSettings();

  const posting = debit ?? credit;

  return (
    <>
      {JOURNAL_POSTING_SIDES.map((side) => {
        const accountId = line[side]?.accountId;

        return (
          <TableCell key={side} className="whitespace-normal">
            <div className="max-w-48 xl:w-48">
              {nonNullish(accountId) && (
                <PostingAccount
                  accountId={accountId}
                  account={accounts.get(accountId)}
                  truncate={truncate}
                />
              )}
            </div>
          </TableCell>
        );
      })}
      <TableCell className="whitespace-normal">
        <span className={cn("flex items-center gap-2", truncate && "max-w-48 xl:w-48")}>
          {truncate && nonNullish(posting?.description) ? (
            <TruncatedText text={posting.description} />
          ) : (
            posting?.description
          )}
          {vat && <Badge variant="outline">{i18n.journal.label.vat_posting}</Badge>}
        </span>
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {nonNullish(posting) && (
          <PostingAmount
            posting={posting}
            amount={debit?.debit ?? posting.credit}
            baseCurrency={accountingSettings?.baseCurrency}
          />
        )}
      </TableCell>
    </>
  );
};
