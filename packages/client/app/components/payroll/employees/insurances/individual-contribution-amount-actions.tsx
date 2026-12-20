import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { DeleteIndividualContributionAmount } from "~/components/payroll/employees/insurances/delete-individual-contribution-amount";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const IndividualContributionAmountActions = ({
  amount,
  amountPath,
}: {
  amount: Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];
  amountPath: string;
}) => {
  const { i18n } = useI18n();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={amount}
      testId={testIds.pensions.actions}
      items={
        <WriteGuard>
          <DropdownMenuItem
            render={<Link to={`${amountPath}/edit`} />}
            {...testId(testIds.pensions.edit)}
          >
            {i18n.core.action.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeleteIndividualContributionAmount
        amount={amount}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </RecordActions>
  );
};
