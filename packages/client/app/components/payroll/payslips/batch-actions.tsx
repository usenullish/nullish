import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteBatch } from "~/components/payroll/payslips/delete-batch";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const BatchActions = ({
  batch,
  payslips,
}: Pick<Api["BatchSummaries"]["Client"]["BatchSummary"], "batch" | "payslips">) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={batch}
      items={
        <>
          <DropdownMenuItem
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).to({
                  path: `/payslips/${batch.id}`,
                })}
              />
            }
          >
            {i18n.core.action.open}
          </DropdownMenuItem>
          {batch.status === BatchStatus.DRAFT && (
            <WriteGuard>
              {payslips.drafts > 0 && (
                <DropdownMenuItem
                  render={
                    <Link
                      to={PayrollPath.create({ organizationId: organization.id }).to({
                        path: `/payslips/${batch.id}/finalize`,
                      })}
                    />
                  }
                >
                  {i18n.payslips.action.finalize}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                render={
                  <Link
                    to={PayrollPath.create({ organizationId: organization.id }).to({
                      path: `/payslips/${batch.id}/add-missing`,
                    })}
                  />
                }
              >
                {i18n.payslips.action.add_missing}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
                {i18n.core.action.delete}
              </DropdownMenuItem>
            </WriteGuard>
          )}
          {batch.status === BatchStatus.ISSUED && (
            <WriteGuard>
              <DropdownMenuItem
                render={
                  <Link
                    to={PayrollPath.create({ organizationId: organization.id }).to({
                      path: `/payslips/${batch.id}/pay`,
                    })}
                  />
                }
              >
                {i18n.payslips.action.pay}
              </DropdownMenuItem>
            </WriteGuard>
          )}
        </>
      }
    >
      <DeleteBatch batch={batch} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </RecordActions>
  );
};
