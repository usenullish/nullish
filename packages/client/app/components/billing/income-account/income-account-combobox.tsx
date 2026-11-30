import type { Nullable, Option } from "@usenullish/nullish-common";
import { AccountType } from "@usenullish/nullish-schema/db";
import { AccountCombobox } from "~/components/settings/accounts/combobox/account-combobox";
import type { AccountUi } from "~/kit/data/accounts.hooks";

export const IncomeAccountCombobox = ({
  id,
  incomeAccountId,
  placeholder,
}: {
  id: string;
  incomeAccountId: Option<Nullable<AccountUi["account"]["id"]>>;
  placeholder?: string;
}) => (
  <AccountCombobox
    id={id}
    name="incomeAccountId"
    defaultAccountId={incomeAccountId ?? undefined}
    filter={({ account: { type } }) => type === AccountType.INCOME}
    placeholder={placeholder}
    required={false}
    postableOnly
  />
);
