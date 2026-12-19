import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import { nonNullish } from "@usenullish/nullish-common";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { IssueSalaryCertificate } from "~/components/payroll/employees/certificates/issue-salary-certificate";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const SalaryCertificateActions = ({
  certificate,
  attributes,
}: Api["SalaryCertificateSummaries"]["Client"]["SalaryCertificateSummary"]) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();
  const [issueOpen, setIssueOpen] = useState(false);

  return (
    <RecordActions
      record={certificate}
      testId={testIds.salaryCertificates.actions}
      items={
        <>
          {certificate.status === SalaryCertificateStatus.DRAFT && (
            <WriteGuard>
              {nonNullish(attributes) && (
                <DropdownMenuItem
                  render={
                    <Link
                      to={PayrollPath.create({ organizationId: organization.id }).toEmployee({
                        employeeId: employee.id,
                        path: `/certificates/${attributes.id}/edit`,
                      })}
                    />
                  }
                  {...testId(testIds.salaryCertificates.edit)}
                >
                  {i18n.core.action.edit}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => setIssueOpen(true)}
                {...testId(testIds.salaryCertificates.issue)}
              >
                {i18n.salary_certificates.action.issue}
              </DropdownMenuItem>
            </WriteGuard>
          )}
          <DropdownMenuItem
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).toEmployee({
                  employeeId: employee.id,
                  path: `/certificates/${certificate.year}/pdf`,
                })}
              />
            }
            {...testId(testIds.salaryCertificates.print)}
          >
            {i18n.salary_certificates.action.print}
          </DropdownMenuItem>
        </>
      }
    >
      <IssueSalaryCertificate
        certificate={certificate}
        open={issueOpen}
        onOpenChange={setIssueOpen}
      />
    </RecordActions>
  );
};
