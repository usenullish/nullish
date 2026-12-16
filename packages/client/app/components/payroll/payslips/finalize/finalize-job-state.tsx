import { ViewTransition } from "react";
import { useRevalidator } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchesService } from "~/lib/services/batches.services";
import { TextShimmerLoader } from "~/ui/components/loader";
import { useI18n } from "~/kit/i18n/i18n.context";
import { usePollJobState } from "~/kit/data/job-state.hooks";

type JobState = Api["BatchesIssue"]["Client"]["IssuePayslipsJobStateResponse"];

const POLL_INTERVAL_MS = 1000;
const POLL_MAX_ATTEMPTS = 120;

export const FinalizeJobState = ({
  batchId,
  jobId,
  onDone,
}: {
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
  jobId: Api["BatchesIssue"]["Client"]["IssuePayslipsResponse"]["jobId"];
  onDone: (state: JobState) => void;
}) => {
  const { i18n } = useI18n();
  const { revalidate } = useRevalidator();

  const { timedOut } = usePollJobState({
    jobId,
    getJobState: () => BatchesService.create().getIssueJobState({ batchId, jobId }),
    onDone: async (state) => {
      await revalidate();
      onDone(state);
    },
    intervalMs: POLL_INTERVAL_MS,
    maxAttempts: POLL_MAX_ATTEMPTS,
  });

  if (timedOut) {
    return (
      <ViewTransition>
        <p className="text-center text-xs text-muted-foreground">{i18n.payslips.text.timeout}</p>
      </ViewTransition>
    );
  }

  return (
    <div className="flex justify-center">
      <TextShimmerLoader text={i18n.payslips.text.finalizing} size="sm" />
    </div>
  );
};
