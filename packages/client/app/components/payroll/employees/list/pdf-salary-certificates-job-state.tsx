import { ViewTransition } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { SalaryCertificatesService } from "~/lib/services/salary-certificates.services";
import { TextShimmerLoader } from "~/ui/components/loader";
import { useI18n } from "~/kit/i18n/i18n.context";
import { usePollJobState } from "~/kit/data/job-state.hooks";

type JobState = Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesJobStateResponse"];

const POLL_INTERVAL_MS = 1000;
const POLL_MAX_ATTEMPTS = 120;

export const PdfSalaryCertificatesJobState = ({
  organizationId,
  jobId,
  onDone,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  jobId: Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"]["jobId"];
  onDone: (state: JobState) => void;
}) => {
  const { i18n } = useI18n();

  const { timedOut } = usePollJobState({
    jobId,
    getJobState: () =>
      SalaryCertificatesService.create().getPdfJobState({ orgId: organizationId, jobId }),
    onDone,
    intervalMs: POLL_INTERVAL_MS,
    maxAttempts: POLL_MAX_ATTEMPTS,
  });

  if (timedOut) {
    return (
      <ViewTransition>
        <p className="text-center text-xs text-muted-foreground">
          {i18n.salary_certificates.text.timeout}
        </p>
      </ViewTransition>
    );
  }

  return (
    <div className="flex justify-center">
      <TextShimmerLoader text={i18n.salary_certificates.text.printing_selected} size="sm" />
    </div>
  );
};
