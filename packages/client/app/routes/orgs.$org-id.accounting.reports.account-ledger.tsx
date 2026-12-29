import type { Route } from "./+types/orgs.$org-id.accounting.reports.account-ledger";
import { isNullish, nonNullish } from "@usenullish/nullish-common";
import { AccountLedgerAccounts } from "~/components/reports/account-ledger-accounts";
import { AccountLedgerTable } from "~/components/reports/account-ledger-table";
import { ReportPeriodSelect } from "~/components/reports/report-period";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useAccountsUi } from "~/kit/data/accounts.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { loadAccountLedgerData } from "~/context/loaders/account-ledger.loader.server";
import { PERIOD_ID_KEY } from "~/context/constants/periods.constants";
import { AccountLedgerFilters } from "~/components/reports/account-ledger-filters";

export const loader = async (args: Route.LoaderArgs) => {
  return await loadAccountLedgerData(args);
};

const AccountLedgerPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const accountingSettings = useOptionalAccountingSettings();
  const { accounts } = useAccountsUi();
  const { periods, period, accountIds, accountId, postings, totals, total } = loaderData;

  if (isNullish(period)) {
    return <p className="text-xs text-muted-foreground">{i18n.periods.text.empty}</p>;
  }

  const accountsById = new Map(accounts.map((accountUi) => [accountUi.account.id, accountUi]));
  const parentIds = new Set(accounts.map(({ account: { parentId } }) => parentId));

  const activeAccounts = accountIds
    .map((id) => accountsById.get(id))
    .filter(nonNullish)
    .filter(({ account: { id } }) => !parentIds.has(id));

  const current = activeAccounts.find(({ account: { id } }) => id === accountId);

  return (
    <ListPage>
      <div className="flex flex-wrap items-center gap-2">
        <ReportPeriodSelect periods={periods} period={period} name={PERIOD_ID_KEY} />

        {nonNullish(current) && <AccountLedgerFilters />}
      </div>

      {isNullish(current) ? (
        <p className="text-xs text-muted-foreground">{i18n.reports.text.account_ledger_empty}</p>
      ) : (
        <>
          <AccountLedgerAccounts accounts={activeAccounts} accountId={current.account.id} />

          <AccountLedgerTable
            postings={postings}
            totals={totals}
            baseCurrency={accountingSettings?.baseCurrency}
          />

          <Pagination count={postings.length} total={total} />
        </>
      )}
    </ListPage>
  );
};

export default AccountLedgerPage;
