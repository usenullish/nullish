import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];

export const useInsurancePensionPath = () => {
  const organization = useOrganization();

  return ({ employee, amounts }: InsuranceSummary) => {
    const [amount, ...others] = amounts;

    return PayrollPath.create({ organizationId: organization.id }).toEmployee({
      employeeId: employee.id,
      path: isNullish(amount)
        ? "/insurances/pension/new"
        : others.length === 0
          ? `/insurances/${amount.id}/edit`
          : "/insurances",
    });
  };
};
