import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteRecord } from "~/components/core/delete-record";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { ExemptionWaiversService } from "~/lib/services/employments+exemption-waivers.services";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { PayrollPath } from "~/navigation";

export const ExemptionWaiverActions = ({
  waiver,
}: {
  waiver: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={waiver}
      items={
        <WriteGuard>
          <DropdownMenuItem
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).toEmployee({
                  employeeId: employee.id,
                  path: `/exemptions/${waiver.id}`,
                })}
              />
            }
          >
            {i18n.core.action.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeleteRecord
        delete={() => ExemptionWaiversService.create().delete({ id: waiver.id })}
        texts={{
          title: replacePlaceholders(i18n.exemptions.text.delete_title, {
            "{year}": `${waiver.startYear}`,
          }),
          description: i18n.exemptions.text.delete_description,
          success: i18n.exemptions.toast.delete_success,
          error: i18n.exemptions.toast.delete_error,
        }}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </RecordActions>
  );
};
