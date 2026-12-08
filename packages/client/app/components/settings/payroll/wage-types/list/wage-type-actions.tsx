import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteWageType } from "~/components/settings/payroll/wage-types/delete/delete-wage-type";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const WageTypeActions = ({
  summary: { wageType, systemPurpose },
  name,
}: {
  summary: Api["WageTypeSummaries"]["Client"]["WageTypeSummary"];
  name: string;
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={wageType}
      items={
        <WriteGuard>
          <DropdownMenuItem
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).to({
                  path: `/settings/wage-types/${wageType.id}`,
                })}
              />
            }
          >
            {i18n.core.action.edit}
          </DropdownMenuItem>
          {systemPurpose === null && (
            <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
              {i18n.core.action.delete}
            </DropdownMenuItem>
          )}
        </WriteGuard>
      }
    >
      {systemPurpose === null && (
        <DeleteWageType
          wageType={wageType}
          name={name}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
        />
      )}
    </RecordActions>
  );
};
