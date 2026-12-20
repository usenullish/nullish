import { Link } from "react-router";
import { Plus } from "lucide-react";
import { isNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { ExemptionWaiversTable } from "~/components/payroll/employees/exemptions/exemption-waivers-table";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const Exemptions = ({
  employment,
  waivers,
}: {
  employment: Option<Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number]>;
  waivers: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();

  const employeePath = (path: `/${string}`) =>
    PayrollPath.create({ organizationId: organization.id }).toEmployee({
      employeeId: employee.id,
      path,
    });

  if (isNullish(employment)) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-xs text-muted-foreground">{i18n.exemptions.text.no_employment}</p>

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
      <div className="flex flex-wrap items-center justify-end gap-2">
        <WriteGuard>
          <Button
            nativeButton={false}
            render={<Link to={employeePath("/exemptions/new")} />}
            {...testId(testIds.exemptions.add)}
          >
            <Plus />
            {i18n.exemptions.action.add}
          </Button>
        </WriteGuard>
      </div>

      <ExemptionWaiversTable waivers={waivers} />
    </div>
  );
};
