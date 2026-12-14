import type { Route } from "./+types/orgs.$org-id.payroll.insurances";
import { useLocation } from "react-router";
import { InsurancesGrid } from "~/components/payroll/insurances/insurances-grid";
import { loadInsurances } from "~/context/loaders/insurances.loader.server";

export const loader = async (args: Route.LoaderArgs) => {
  return await loadInsurances(args);
};

const PayrollInsurancesPage = ({ loaderData }: Route.ComponentProps) => {
  const { search } = useLocation();

  return (
    <InsurancesGrid
      key={search}
      summaries={loaderData.summaries?.data ?? []}
      rates={loaderData.rates?.data ?? []}
      validOn={loaderData.validOn}
    />
  );
};

export default PayrollInsurancesPage;
