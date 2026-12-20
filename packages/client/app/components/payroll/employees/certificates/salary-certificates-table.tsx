import type { Api } from "@usenullish/nullish-schema/server";
import { SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { Badge } from "~/ui/components/badge";
import { Pagination } from "~/components/core/pagination";
import { SalaryCertificateActions } from "~/components/payroll/employees/certificates/salary-certificate-actions";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const SalaryCertificatesTable = ({
  certificateSummaries,
}: {
  certificateSummaries: Api["SalaryCertificateSummaries"]["Client"]["SalaryCertificateSummary"][];
}) => {
  const { i18n } = useI18n();

  return (
    <div className="flex flex-col gap-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.salary_certificates.label.year}</TableHead>
            <TableHead>{i18n.core.label.status}</TableHead>
            <TableHead className="w-px" />
          </TableRow>
        </TableHeader>

        <TableBody>
          {certificateSummaries.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3} className="text-muted-foreground">
                {i18n.salary_certificates.text.empty}
              </TableCell>
            </TableRow>
          ) : (
            certificateSummaries.map(({ certificate, attributes }) => (
              <TableRow key={certificate.id} {...testId(testIds.salaryCertificates.certificate)}>
                <TableCell className="tabular-nums">{certificate.year}</TableCell>
                <TableCell>
                  <Badge
                    variant={
                      certificate.status === SalaryCertificateStatus.DRAFT ? "outline" : "secondary"
                    }
                  >
                    {i18n.salary_certificates.status[certificate.status]}
                  </Badge>
                </TableCell>
                <TableCell className="w-px">
                  <SalaryCertificateActions certificate={certificate} attributes={attributes} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Pagination count={certificateSummaries.length} />
    </div>
  );
};
