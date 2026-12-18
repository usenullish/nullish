import type { PdfSalaryCertificatesOutput } from "@usenullish/nullish-schema/jobs";
import type { Api } from "@usenullish/nullish-schema/server";
import { API_URL } from "~/env";
import { Button } from "~/ui/components/button";
import { useI18n } from "~/kit/i18n/i18n.context";

export const DownloadSalaryCertificates = ({
  organizationId,
  documentId,
  output,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  documentId: string;
  output: PdfSalaryCertificatesOutput;
}) => {
  const { i18n } = useI18n();

  return (
    <Button
      nativeButton={false}
      render={
        // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- labelled by the Button's children
        <a
          href={`${API_URL}/organizations/${organizationId}/payroll/salary-certificates/pdf/documents/${output}/${documentId}/download`}
          target="_blank"
          rel="noopener noreferrer"
        />
      }
    >
      {i18n.salary_certificates.action.download}
    </Button>
  );
};
