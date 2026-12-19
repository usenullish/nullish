import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { PayslipStatus } from "@usenullish/nullish-schema/db";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeletePayslip } from "~/components/payroll/payslips/delete-payslip";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const PayslipActions = ({
  payslip,
}: {
  payslip: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={payslip}
      testId={testIds.payslips.actions}
      items={
        <>
          <DropdownMenuItem
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).to({
                  path: `/payslips/${payslip.batchId}/${payslip.id}`,
                })}
              />
            }
            {...testId(testIds.payslips.open)}
          >
            {i18n.core.action.open}
          </DropdownMenuItem>
          {payslip.status === PayslipStatus.ISSUED && (
            <WriteGuard>
              <DropdownMenuItem
                render={
                  <Link
                    to={PayrollPath.create({ organizationId: organization.id }).to({
                      path: `/payslips/${payslip.batchId}/${payslip.id}/pay`,
                    })}
                  />
                }
              >
                {i18n.payslips.action.pay}
              </DropdownMenuItem>
            </WriteGuard>
          )}
          <DropdownMenuItem
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).to({
                  path: `/payslips/${payslip.batchId}/${payslip.id}/pdf`,
                })}
              />
            }
          >
            {i18n.payslips.action.print}
          </DropdownMenuItem>
          {payslip.status === PayslipStatus.DRAFT && (
            <WriteGuard>
              <DropdownMenuItem
                onClick={() => setDeleteOpen(true)}
                {...testId(testIds.payslips.delete)}
              >
                {i18n.core.action.delete}
              </DropdownMenuItem>
            </WriteGuard>
          )}
        </>
      }
    >
      <DeletePayslip payslip={payslip} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </RecordActions>
  );
};
