import { Link } from "react-router";
import { Plus } from "lucide-react";
import { isNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { NoContracts } from "~/components/payroll/employees/insurances/insurance-contracts";
import { InsurancesTable } from "~/components/payroll/employees/insurances/insurances-table";
import type { Contract } from "~/context/form/employment-contributions.form";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const Insurances = ({
  employment,
  contracts,
  contributions,
  amounts,
}: {
  employment: Option<Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number]>;
  contracts: Contract[];
  contributions: Api["EmploymentContributions"]["Client"]["EmploymentContribution"][];
  amounts: Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();

  const employeePath = (path: `/${string}`) =>
    PayrollPath.create({ organizationId: organization.id }).to({
      path: `/employees/${employee.id}${path}`,
    });

  if (isNullish(employment)) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-xs text-muted-foreground">{i18n.insurances.text.no_employment}</p>

        <WriteGuard>
          <Button nativeButton={false} render={<Link to={employeePath("/employments/new")} />}>
            <Plus />
            {i18n.employments.action.add}
          </Button>
        </WriteGuard>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {contracts.length === 0 && <NoContracts />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterSelect
            name="includeEnded"
            label={i18n.insurances.label.status}
            emptyLabel={i18n.insurances.label.active}
            options={[{ value: "true", label: i18n.core.label.all }]}
          />
        </ListFilters>

        <WriteGuard>
          <Button nativeButton={false} render={<Link to={employeePath("/insurances/new")} />}>
            <Plus />
            {i18n.insurances.action.add}
          </Button>
        </WriteGuard>
      </div>

      <InsurancesTable
        contributions={contributions}
        amounts={amounts}
        amountsPath={employeePath("/insurances")}
      />
    </div>
  );
};
