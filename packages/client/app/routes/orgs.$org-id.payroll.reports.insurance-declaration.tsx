import type { Route } from "./+types/orgs.$org-id.payroll.reports.insurance-declaration";
import { InsuranceDeclaration } from "~/components/payroll/reports/insurance-declaration";
import { loadInsuranceDeclarationData } from "~/context/loaders/insurance-declaration.loader.server";

export const loader = async (args: Route.LoaderArgs) => {
  return await loadInsuranceDeclarationData(args);
};

const PayrollInsuranceDeclarationPage = ({
  loaderData: { year, declaration },
}: Route.ComponentProps) => <InsuranceDeclaration year={year} declaration={declaration} />;

export default PayrollInsuranceDeclarationPage;
