import { isNullish } from "@usenullish/nullish-common";
import { ViewTransition } from "react";
import { Check } from "lucide-react";
import { PdfSalaryCertificatesOutput } from "@usenullish/nullish-schema/jobs";
import type { Api } from "@usenullish/nullish-schema/server";
import { SalaryCertificatesService } from "~/lib/services/salary-certificates.services";
import { DownloadSalaryCertificates } from "~/components/payroll/employees/certificates/generate/download-salary-certificates";
import { TextShimmerLoader } from "~/ui/components/loader";
import { useI18n } from "~/kit/i18n/i18n.context";
import { usePollJobState } from "~/kit/data/job-state.hooks";

export const PdfSalaryCertificateJobState = ({
  organizationId,
  jobId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  jobId: Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"]["jobId"];
}) => {
  const { i18n } = useI18n();
  const { state, timedOut } = usePollJobState({
    jobId,
    getJobState: () =>
      SalaryCertificatesService.create().getPdfJobState({ orgId: organizationId, jobId }),
  });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 py-10">
      {state?.status === "completed" && (
        <ViewTransition>
          <div className="flex flex-col items-start gap-4">
            <p className="flex items-center gap-2 text-xs">
              <Check className="size-4" />
              {i18n.salary_certificates.text.printed}
            </p>
            <DownloadSalaryCertificates
              organizationId={organizationId}
              documentId={state.result.documentId}
              output={PdfSalaryCertificatesOutput.Joined}
            />
          </div>
        </ViewTransition>
      )}

      {state?.status === "failed" && (
        <ViewTransition>
          <p className="text-xs text-destructive">
            {i18n.salary_certificates.text.print_failed}
            {state.reason ? `: ${state.reason}` : ""}
          </p>
        </ViewTransition>
      )}

      {timedOut && (
        <ViewTransition>
          <p className="text-xs text-muted-foreground">{i18n.salary_certificates.text.timeout}</p>
        </ViewTransition>
      )}

      {isNullish(state) && !timedOut && (
        <TextShimmerLoader text={i18n.salary_certificates.state.printing} size="sm" />
      )}
    </div>
  );
};
