import type { Route } from "./+types/orgs.$org-id.payroll.settings.contributions";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { Pagination } from "~/components/core/pagination";
import { ContributionRateSummariesTable } from "~/components/settings/payroll/contributions/list/contribution-rate-summaries-table";
import { ENDS_FROM_KEY } from "~/context/constants/contributions.constants";
import { ContributionRatesToolbar } from "~/components/settings/payroll/contributions/list/contribution-rates-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  const url = new URL(args.request.url);

  const endsFrom = url.searchParams.get(ENDS_FROM_KEY) ?? `${new Date().getFullYear()}-01-01`;

  url.searchParams.set(ENDS_FROM_KEY, endsFrom);

  const summaries = await ContributionRateSummariesServer.create().listContributionRateSummaries({
    ...args,
    request: new Request(url, args.request),
  });

  return { summaries, endsFrom };
};

const PayrollContributionsPage = ({ loaderData }: Route.ComponentProps) => {
  const summaries = loaderData.summaries?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <ContributionRatesToolbar endsFrom={loaderData.endsFrom} />

      <ContributionRateSummariesTable summaries={summaries} />

      <Pagination count={summaries.length} />
    </div>
  );
};

export default PayrollContributionsPage;
