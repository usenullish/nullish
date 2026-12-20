import { useState } from "react";
import { Link } from "react-router";
import { MoreHorizontal } from "lucide-react";
import { isNullish, type Nullable, nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import {
  PayslipContributionPayer,
  type PayslipContributionType,
} from "@usenullish/nullish-schema/db";
import { Button } from "~/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { DeleteRecord } from "~/components/core/delete-record";
import { type AuditedRecord, RecordDetails } from "~/components/core/record-details";
import { payslipContributionRecords } from "~/components/payroll/payslips/_payslip-contribution-records";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type PayslipLineContributionSummary =
  Api["PayslipLineContributionSummaries"]["Client"]["PayslipLineContributionSummary"];

type Payer = PayslipLineContributionSummary["employee"];

const toAuditedRecord = ({ id, createdAt, updatedAt, version }: Payer): AuditedRecord[] =>
  isNullish(id) || isNullish(createdAt) || isNullish(updatedAt) || isNullish(version)
    ? []
    : [{ id, createdAt, updatedAt, version }];

export const PayslipContributionActions = ({
  summary: { employee, employer },
  contributionType,
  editable,
  payslipPath,
}: {
  summary: Pick<PayslipLineContributionSummary, "employee" | "employer">;
  contributionType: PayslipContributionType;
  editable: boolean;
  payslipPath: string;
}) => {
  const { i18n } = useI18n();

  const [deleteId, setDeleteId] = useState<Nullable<string>>(null);
  const [details, setDetails] = useState<Nullable<AuditedRecord>>(null);

  const records = payslipContributionRecords[contributionType];

  const shares = [
    ...toAuditedRecord(employee).map((record) => ({
      payer: PayslipContributionPayer.EMPLOYEE,
      record,
    })),
    ...toAuditedRecord(employer).map((record) => ({
      payer: PayslipContributionPayer.EMPLOYER,
      record,
    })),
  ];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={i18n.core.action.more_actions} />
          }
          {...testId(testIds.payslipContributions.actions)}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          {editable && (
            <WriteGuard>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger {...testId(testIds.payslipContributions.edit)}>
                  {i18n.core.action.edit}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {shares.map(({ payer, record: { id } }) => (
                    <DropdownMenuItem
                      key={id}
                      render={<Link to={`${payslipPath}/${records.segment}/${id}/edit`} />}
                      {...testId(`${testIds.payslipContributions.edit}-${payer}`)}
                    >
                      {i18n.contributions.payer[payer]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuSub>
                <DropdownMenuSubTrigger>{i18n.core.action.delete}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {shares.map(({ payer, record: { id } }) => (
                    <DropdownMenuItem key={id} onClick={() => setDeleteId(id)}>
                      {i18n.contributions.payer[payer]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </WriteGuard>
          )}

          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{i18n.core.action.details}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {shares.map(({ payer, record }) => (
                <DropdownMenuItem key={record.id} onClick={() => setDetails(record)}>
                  {i18n.contributions.payer[payer]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>

      {nonNullish(deleteId) && (
        <DeleteRecord
          delete={() => records.delete({ id: deleteId })}
          texts={{
            title: i18n.payslip_contributions.text.delete_title,
            description: i18n.payslip_contributions.text.delete_description,
            success: i18n.payslip_contributions.toast.delete_success,
            error: i18n.payslip_contributions.toast.delete_error,
          }}
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleteId(null);
            }
          }}
        />
      )}

      {nonNullish(details) && (
        <RecordDetails
          open
          onOpenChange={(open) => {
            if (!open) {
              setDetails(null);
            }
          }}
          record={details}
        />
      )}
    </>
  );
};
