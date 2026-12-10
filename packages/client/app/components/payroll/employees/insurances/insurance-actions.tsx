import { useState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteRecord } from "~/components/core/delete-record";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";
import { EmploymentContributionsService } from "~/lib/services/employments+contributions.services";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useI18n } from "~/kit/i18n/i18n.context";

export const InsuranceActions = ({
  contribution,
}: {
  contribution: Api["EmploymentContributions"]["Client"]["EmploymentContribution"];
}) => {
  const { i18n } = useI18n();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const insuranceLabel = useInsuranceLabel();

  return (
    <RecordActions
      record={contribution}
      items={
        <WriteGuard>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeleteRecord
        delete={() => EmploymentContributionsService.create().delete({ id: contribution.id })}
        texts={{
          title: replacePlaceholders(i18n.insurances.text.insurance_delete_title, {
            "{name}": insuranceLabel(contribution),
          }),
          description: i18n.insurances.text.insurance_delete_description,
          success: i18n.insurances.toast.insurance_delete_success,
          error: i18n.insurances.toast.insurance_delete_error,
        }}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </RecordActions>
  );
};
