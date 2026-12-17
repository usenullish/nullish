import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import { isNullish } from "@usenullish/nullish-common";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { PayrollPath } from "~/navigation";

export const SalaryCertificateActions = ({
  certificate,
  attributes,
}: Api["SalaryCertificateSummaries"]["Client"]["SalaryCertificateSummary"]) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();

  return (
    <RecordActions
      record={certificate}
      items={
        certificate.status === SalaryCertificateStatus.DRAFT &&
        !isNullish(attributes) && (
          <WriteGuard>
            <DropdownMenuItem
              render={
                <Link
                  to={PayrollPath.create({ organizationId: organization.id }).toEmployee({
                    employeeId: employee.id,
                    path: `/certificates/${attributes.id}/edit`,
                  })}
                />
              }
            >
              {i18n.core.action.edit}
            </DropdownMenuItem>
          </WriteGuard>
        )
      }
    />
  );
};
