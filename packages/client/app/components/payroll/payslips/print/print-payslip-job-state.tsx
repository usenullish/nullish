import { isNullish } from "@usenullish/nullish-common";
import { ViewTransition } from "react";
import { Check } from "lucide-react";
import { PdfOutput } from "@usenullish/nullish-schema/jobs";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchesService } from "~/lib/services/batches.services";
import { DownloadPayslips } from "~/components/payroll/payslips/print/download-payslips";
import { TextShimmerLoader } from "~/ui/components/loader";
import { useI18n } from "~/kit/i18n/i18n.context";
import { usePollJobState } from "~/kit/data/job-state.hooks";

export const PrintPayslipJobState = ({
  batchId,
  jobId,
}: {
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
  jobId: Api["BatchesPdf"]["Client"]["PdfPayslipsResponse"]["jobId"];
}) => {
  const { i18n } = useI18n();
  const { state, timedOut } = usePollJobState({
    jobId,
    getJobState: () => BatchesService.create().getPdfJobState({ batchId, jobId }),
  });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 py-10">
      {state?.status === "completed" && (
        <ViewTransition>
          <div className="flex flex-col items-start gap-4">
            <p className="flex items-center gap-2 text-xs">
              <Check className="size-4" />
              {i18n.payslips.text.printed}
            </p>
            <DownloadPayslips
              batchId={batchId}
              documentId={state.result.documentId}
              output={PdfOutput.Joined}
            />
          </div>
        </ViewTransition>
      )}

      {state?.status === "failed" && (
        <ViewTransition>
          <p className="text-xs text-destructive">
            {i18n.payslips.text.print_failed}
            {state.reason ? `: ${state.reason}` : ""}
          </p>
        </ViewTransition>
      )}

      {timedOut && (
        <ViewTransition>
          <p className="text-xs text-muted-foreground">{i18n.payslips.text.timeout}</p>
        </ViewTransition>
      )}

      {isNullish(state) && !timedOut && (
        <TextShimmerLoader text={i18n.payslips.state.printing} size="sm" />
      )}
    </div>
  );
};
