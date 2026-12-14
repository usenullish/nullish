import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PayslipActions = ({
  payslip,
}: {
  payslip: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <RecordActions
      record={payslip}
      items={
        <DropdownMenuItem
          render={
            <Link
              to={PayrollPath.create({ organizationId: organization.id }).to({
                path: `/payslips/${payslip.batchId}/${payslip.id}`,
              })}
            />
          }
        >
          {i18n.core.action.open}
        </DropdownMenuItem>
      }
    />
  );
};
