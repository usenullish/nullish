import { Link } from "react-router";
import { Plus } from "lucide-react";
import { isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { ExemptionWaiversTable } from "~/components/payroll/employees/retirement/exemption-waivers-table";
import { Button } from "~/ui/components/button";
import { retirementYear } from "~/components/payroll/employees/retirement/_retirement";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const Retirement = ({
  employment,
  waivers,
  settings,
  currentYear,
}: {
  employment: Option<Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number]>;
  waivers: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"][];
  settings: Api["StatutorySettings"]["Client"]["StatutorySetting"][];
  currentYear: number;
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
        <p className="text-xs text-muted-foreground">{i18n.retirement.text.no_employment}</p>

        <WriteGuard>
          <Button nativeButton={false} render={<Link to={employeePath("/employments/new")} />}>
            <Plus />
            {i18n.employments.action.add}
          </Button>
        </WriteGuard>
      </div>
    );
  }

  const retiresIn = retirementYear({ bornOn: employee.bornOn, settings });

  return (
    <div className="flex flex-col gap-4">
      {nonNullish(retiresIn) && retiresIn > currentYear && (
        <p className="text-xs text-muted-foreground">
          {replacePlaceholders(i18n.retirement.text.retires_in, {
            "{name}": employee.firstName,
            "{year}": `${retiresIn}`,
          })}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <WriteGuard>
          <Button nativeButton={false} render={<Link to={employeePath("/retirement/new")} />}>
            <Plus />
            {i18n.retirement.action.add}
          </Button>
        </WriteGuard>
      </div>

      <ExemptionWaiversTable waivers={waivers} />
    </div>
  );
};
