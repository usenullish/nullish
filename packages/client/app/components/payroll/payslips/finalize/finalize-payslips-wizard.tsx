import { startTransition, useActionState, useCallback, useState, ViewTransition } from "react";
import { Link, Navigate } from "react-router";
import { Check, CircleAlert } from "lucide-react";
import { isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseIssuePayslipsAction } from "~/context/form/issue-payslips.form";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { Amount } from "~/components/core/amount";
import { FinalizeJobState } from "~/components/payroll/payslips/finalize/finalize-job-state";
import { payslipsPath } from "~/components/payroll/payslips/generate/generate-payslips-step";
import { WizardLayout } from "~/components/layout/wizard-layout";
import { WizardProgress } from "~/components/layout/wizard-progress";
import { Alert, AlertDescription, AlertTitle } from "~/ui/components/alert";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type Batch = Api["Batches"]["Client"]["Batch"];
type BatchSummary = Api["BatchSummaries"]["Client"]["BatchSummary"];
type IssuePayslipsResponse = Api["BatchesIssue"]["Client"]["IssuePayslipsResponse"];
type JobState = Api["BatchesIssue"]["Client"]["IssuePayslipsJobStateResponse"];

const FINALIZE_PAYSLIPS_STEPS = ["payslips", "processing", "result"] as const;

export const FinalizePayslipsWizard = ({
  organizationId,
  batchSummary,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  batchSummary: BatchSummary;
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();
  const canWrite = useCanWrite({ organizationId });

  const [issued, setIssued] = useState<Option<IssuePayslipsResponse>>(undefined);
  const [jobState, setJobState] = useState<Option<JobState>>(undefined);

  const { batch, payslips, baseCurrency, totals } = batchSummary;

  const onIssued = (next: IssuePayslipsResponse) => startTransition(() => setIssued(next));

  const onDone = useCallback((state: JobState) => startTransition(() => setJobState(state)), []);

  const batchTo = PayrollPath.create({ organizationId }).to({ path: `/payslips/${batch.id}` });

  if (!canWrite) {
    return <Navigate to={payslipsPath({ organizationId })} replace />;
  }

  if (isNullish(issued) && batch.status !== BatchStatus.DRAFT) {
    return <Navigate to={batchTo} replace />;
  }

  const processing = nonNullish(issued) && isNullish(jobState);
  const succeeded = jobState?.status === "completed";
  const failed = jobState?.status === "failed";

  const current = processing ? "processing" : succeeded ? "result" : "payslips";

  const labels = {
    payslips: i18n.payslips.wizard.payslips,
    processing: i18n.payslips.wizard.finalization,
    result: i18n.payslips.wizard.result,
  };

  return (
    <WizardLayout title={i18n.payslips.action.finalize} closeTo={batchTo}>
      <WizardProgress
        current={current}
        steps={FINALIZE_PAYSLIPS_STEPS.map((key) => ({ key, label: labels[key] }))}
      />

      {current === "payslips" && (
        <div className="flex flex-col gap-1">
          <p className="text-xs text-foreground">
            {replacePlaceholders(i18n.payslips.text.finalize_title, {
              "{month}": formatMonth(batch.startOn),
            })}
          </p>
          <p className="text-xs text-muted-foreground">
            {replacePlaceholders(i18n.payslips.text.to_issue, {
              "{count}": `${payslips.drafts}`,
            })}
            {" · "}
            <Amount amount={totals.toPay} currencyCode={baseCurrency} /> {i18n.payslips.text.to_pay}
          </p>
        </div>
      )}

      {processing && <FinalizeJobState batchId={batch.id} jobId={issued.jobId} onDone={onDone} />}

      {succeeded && <FinalizePayslipsSucceeded batchTo={batchTo} />}

      {failed && (
        <ViewTransition>
          <FinalizePayslipsFailed reason={jobState.reason} />
        </ViewTransition>
      )}

      {current === "payslips" && <FinalizePayslipsAction batch={batch} onIssued={onIssued} />}
    </WizardLayout>
  );
};

const FinalizePayslipsAction = ({
  batch,
  onIssued,
}: {
  batch: Batch;
  onIssued: (next: IssuePayslipsResponse) => void;
}) => {
  const { i18n } = useI18n();

  const issueAction = useActionWithNotifyError<IssuePayslipsResponse>({
    action: buildUseIssuePayslipsAction({ batchId: batch.id }),
    errorMsg: i18n.payslips.toast.finalize_error,
  });

  const [, onAction, pending] = useActionState<FormState<IssuePayslipsResponse>, FormData>(
    async (prevState, formData) => {
      const next = await issueAction(prevState, formData);

      if (next.name === "ready") {
        onIssued(next.result);
      }

      return next;
    },
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })}>
      <FieldGroup>
        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.batches.submitFinalize)}>
            {pending ? i18n.payslips.state.finalizing : i18n.payslips.action.finalize}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};

const FinalizePayslipsFailed = ({ reason }: { reason: Option<string> }) => {
  const { i18n } = useI18n();

  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>{i18n.payslips.text.finalize_failed}</AlertTitle>
      {nonNullish(reason) && <AlertDescription>{reason}</AlertDescription>}
    </Alert>
  );
};

const FinalizePayslipsSucceeded = ({ batchTo }: { batchTo: string }) => {
  const { i18n } = useI18n();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-24 text-center">
      <ViewTransition>
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {i18n.payslips.text.finalized}
          <Check className="size-4" />
        </h2>
      </ViewTransition>

      <Button
        nativeButton={false}
        render={<Link to={batchTo} />}
        {...testId(testIds.batches.openFinalized)}
      >
        {i18n.core.action.open}
      </Button>
    </div>
  );
};
