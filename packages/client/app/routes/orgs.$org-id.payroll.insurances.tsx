import type { Route } from "./+types/orgs.$org-id.payroll.insurances";
import { useLocation } from "react-router";
import { InsuranceSummariesServer } from "~/context/server/insurance-summaries.server";
import { InsurancesGrid } from "~/components/payroll/insurances/insurances-grid";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";

const VALID_ON_KEY = "validOn";

export const loader = async (args: Route.LoaderArgs) => {
  const url = new URL(args.request.url);

  // TODO: this assignation should not happen in the loader same in orgs.$org-id.payroll.settings.contributions.tsx
  const validOn = url.searchParams.get(VALID_ON_KEY) ?? `${new Date().getFullYear()}-01-01`;

  url.searchParams.set(VALID_ON_KEY, validOn);

  const [summaries, rates] = await Promise.all([
    InsuranceSummariesServer.create().listInsuranceSummaries({
      ...args,
      request: new Request(url, args.request),
    }),
    ContributionRateSummariesServer.create().listAll(args),
  ]);

  return { summaries, rates, validOn };
};

const PayrollInsurancesPage = ({ loaderData }: Route.ComponentProps) => {
  const { search } = useLocation();

  const summaries = loaderData.summaries?.data ?? [];

  return (
    <InsurancesGrid
      key={search}
      summaries={summaries}
      rates={loaderData.rates?.data ?? []}
      validOn={loaderData.validOn}
    />
  );
};

export default PayrollInsurancesPage;
