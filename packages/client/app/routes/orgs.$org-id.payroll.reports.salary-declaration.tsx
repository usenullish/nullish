import type { Route } from "./+types/orgs.$org-id.payroll.reports.salary-declaration";
import { SalaryDeclaration } from "~/components/payroll/reports/salary-declaration";
import { loadSalaryDeclarationData } from "~/context/loaders/salary-declaration.loader.server";

export const loader = async (args: Route.LoaderArgs) => {
  return await loadSalaryDeclarationData(args);
};

const PayrollSalaryDeclarationPage = ({
  loaderData: { year, declaration },
}: Route.ComponentProps) => <SalaryDeclaration year={year} declaration={declaration} />;

export default PayrollSalaryDeclarationPage;
