import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.insurances.$amount-id.edit";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { IndividualContributionAmountEdit } from "~/components/payroll/employees/insurances/individual-contribution-amount-edit";
import { IndividualContributionAmountsServer } from "~/context/server/employments+individual-contribution-amounts.server";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).toEmployee({
        employeeId: params.id ?? "",
        path: `/insurances`,
      }),
    label: ({ i18n }) => i18n.insurances.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const amount =
    await IndividualContributionAmountsServer.create().getIndividualContributionAmount(args);

  return { amount };
};

// /orgs/:orgId/payroll/employees/:id/insurances/:amountId/edit
const IndividualContributionAmountEditPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const insurancesPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: `/insurances`,
  });

  const amount = loaderData.amount?.amount;

  if (isNullish(amount)) {
    return <Navigate to={insurancesPath} replace />;
  }

  return <IndividualContributionAmountEdit amount={amount} insurancesPath={insurancesPath} />;
};

export default IndividualContributionAmountEditPage;
