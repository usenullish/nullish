import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { DeleteWage } from "~/components/payroll/employees/wages/delete-wage";
import { useI18n } from "~/kit/i18n/i18n.context";

export const WageActions = ({
  wage,
  wagePath,
}: {
  wage: Api["Wages"]["Client"]["Wage"];
  wagePath: string;
}) => {
  const { i18n } = useI18n();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={wage}
      items={
        <WriteGuard>
          <DropdownMenuItem render={<Link to={`${wagePath}/edit`} />}>
            {i18n.core.action.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeleteWage wage={wage} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </RecordActions>
  );
};
