import { isNullish, type Option, shortenWithMiddleEllipsis } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { TruncatedText } from "~/components/core/truncated-text";
import type { Posting } from "~/components/journal/form/_journal-lines";
import { useAccountName } from "~/kit/data/accounts.hooks";

export const PostingAccount = ({
  accountId,
  account,
  truncate,
}: {
  accountId: Posting["accountId"];
  account: Option<Api["Accounts"]["Client"]["Account"]>;
  truncate: boolean;
}) => {
  const accountName = useAccountName();

  if (isNullish(account)) {
    return shortenWithMiddleEllipsis({ text: accountId });
  }

  const name = accountName(account);

  return (
    <div className="flex flex-col">
      <span className="tabular-nums">{account.code}</span>
      <span className="text-[11px] text-muted-foreground">
        {truncate ? <TruncatedText text={name} /> : name}
      </span>
    </div>
  );
};
