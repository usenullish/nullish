import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { DeletePosition } from "~/components/payroll/employees/positions/delete-position";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PositionActions = ({
  position,
  positionPath,
}: {
  position: Api["Positions"]["Client"]["Position"];
  positionPath: string;
}) => {
  const { i18n } = useI18n();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={position}
      items={
        <WriteGuard>
          <DropdownMenuItem render={<Link to={`${positionPath}/edit`} />}>
            {i18n.core.action.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeletePosition position={position} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </RecordActions>
  );
};
