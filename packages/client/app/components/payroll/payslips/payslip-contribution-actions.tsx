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
import { payslipContributionRecords } from "~/components/payroll/payslips/_payslip-contribution-records";
import { useI18n } from "~/kit/i18n/i18n.context";

type PayslipLineContributionSummary =
  Api["PayslipLineContributionSummaries"]["Client"]["PayslipLineContributionSummary"];

export const PayslipContributionActions = ({
  summary: { employee, employer },
  contributionType,
  payslipPath,
}: {
  summary: Pick<PayslipLineContributionSummary, "employee" | "employer">;
  contributionType: PayslipContributionType;
  payslipPath: string;
}) => {
  const { i18n } = useI18n();

  const [deleteId, setDeleteId] = useState<Nullable<string>>(null);

  const records = payslipContributionRecords[contributionType];

  const shares = [
    { payer: PayslipContributionPayer.EMPLOYEE, id: employee.id },
    { payer: PayslipContributionPayer.EMPLOYER, id: employer.id },
  ].flatMap(({ payer, id }) => (isNullish(id) ? [] : [{ payer, id }]));

  return (
    <WriteGuard>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label={i18n.core.action.more_actions} />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{i18n.core.action.edit}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {shares.map(({ payer, id }) => (
                <DropdownMenuItem
                  key={id}
                  render={<Link to={`${payslipPath}/${records.segment}/${id}/edit`} />}
                >
                  {i18n.contributions.payer[payer]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{i18n.core.action.delete}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {shares.map(({ payer, id }) => (
                <DropdownMenuItem key={id} onClick={() => setDeleteId(id)}>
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
    </WriteGuard>
  );
};
