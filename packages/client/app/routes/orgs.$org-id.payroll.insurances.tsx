import type { Route } from "./+types/orgs.$org-id.payroll.insurances";
import { useLocation } from "react-router";
import { InsurancesGrid } from "~/components/payroll/insurances/insurances-grid";
import { loadInsurances } from "~/context/loaders/insurances.loader.server";
import { ContributionRatesGuard } from "~/components/payroll/insurances/guards/contribution-rates-guard";

export const loader = async (args: Route.LoaderArgs) => {
  return await loadInsurances(args);
};

const PayrollInsurancesPage = ({ loaderData }: Route.ComponentProps) => {
  const { search } = useLocation();

  const rates = loaderData.rates?.data ?? [];

  return (
    <ContributionRatesGuard rates={rates}>
      <InsurancesGrid
        key={search}
        summaries={loaderData.summaries?.data ?? []}
        rates={rates}
        validOn={loaderData.validOn}
      />
    </ContributionRatesGuard>
  );
};

export default PayrollInsurancesPage;
