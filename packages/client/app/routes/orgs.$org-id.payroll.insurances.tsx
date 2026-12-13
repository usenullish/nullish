import type { Route } from "./+types/orgs.$org-id.payroll.insurances";
import { useLocation } from "react-router";
import { toLocalDateString } from "@usenullish/nullish-common";
import { InsuranceSummariesServer } from "~/context/server/insurance-summaries.server";
import { InsurancesGrid } from "~/components/payroll/insurances/insurances-grid";

const VALID_ON_KEY = "validOn";

export const loader = async (args: Route.LoaderArgs) => {
  const url = new URL(args.request.url);

  const validOn = url.searchParams.get(VALID_ON_KEY) ?? toLocalDateString(new Date());

  url.searchParams.set(VALID_ON_KEY, validOn);

  const summaries = await InsuranceSummariesServer.create().listInsuranceSummaries({
    ...args,
    request: new Request(url, args.request),
  });

  return { summaries, validOn };
};

const PayrollInsurancesPage = ({ loaderData }: Route.ComponentProps) => {
  const { search } = useLocation();

  return (
    <InsurancesGrid
      key={search}
      summaries={loaderData.summaries?.data ?? []}
      validOn={loaderData.validOn}
    />
  );
};

export default PayrollInsurancesPage;
