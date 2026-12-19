import { startTransition, useActionState, useCallback, useState, ViewTransition } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { Check, CircleAlert } from "lucide-react";
import { isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import { ApiSchema, type Api } from "@usenullish/nullish-schema/server";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseAddMissingPayslipsAction } from "~/context/form/add-missing-payslips.form";
import { buildUseGeneratePayslipsAction } from "~/context/form/generate-payslips.form";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { BatchMonthFields } from "~/components/payroll/payslips/generate/batch-month-fields";
import { DraftJobState } from "~/components/payroll/payslips/generate/draft-job-state";
import { ExchangeRatesFields } from "~/components/payroll/payslips/generate/exchange-rates-fields";
import { GeneratePayslipsForm } from "~/components/payroll/payslips/generate/generate-payslips-form";
import {
  GeneratePayslipsStep,
  payslipsPath,
} from "~/components/payroll/payslips/generate/generate-payslips-step";
import { Alert, AlertDescription, AlertTitle } from "~/ui/components/alert";
import { Button } from "~/ui/components/button";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type Batch = Api["Batches"]["Client"]["Batch"];
type DraftPayslipsResponse = Api["BatchesDrafts"]["Client"]["DraftPayslipsResponse"];
type JobState = Api["BatchesDrafts"]["Client"]["DraftPayslipsJobStateResponse"];

export const GeneratePayslipsWizard = ({
  organizationId,
  batch,
  mode,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  batch: Batch;
  mode: "generate" | "add-missing";
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();
  const { state } = useLocation();
  const canWrite = useCanWrite({ organizationId });

  const [drafted, setDrafted] = useState<Option<DraftPayslipsResponse>>(
    () => ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema.safeParse(state).data,
  );
  const [withRates, setWithRates] = useState(drafted?.status === "rejected");
  const [jobState, setJobState] = useState<Option<JobState>>(undefined);

  const onDrafted = (next: DraftPayslipsResponse) =>
    startTransition(() => {
      setJobState(undefined);
      setDrafted(next);

      if (next.status === "rejected") {
        setWithRates(true);
      }
    });

  const onDone = useCallback((state: JobState) => startTransition(() => setJobState(state)), []);

  const batchTo = PayrollPath.create({ organizationId }).to({ path: `/payslips/${batch.id}` });

  if (!canWrite) {
    return <Navigate to={payslipsPath({ organizationId })} replace />;
  }

  if (isNullish(drafted) && batch.status !== BatchStatus.DRAFT) {
    return <Navigate to={batchTo} replace />;
  }

  const jobId = drafted?.status === "queued" ? drafted.jobId : undefined;
  const missingRates = drafted?.status === "rejected" ? drafted.exchangeRates : undefined;

  const processing = nonNullish(jobId) && isNullish(jobState);
  const succeeded = jobState?.status === "completed";
  const failed = jobState?.status === "failed";

  const current = processing
    ? "processing"
    : succeeded
      ? "result"
      : nonNullish(missingRates)
        ? "rates"
        : "payslips";

  const intro =
    current === "rates"
      ? i18n.payslips.text.rates_title
      : current === "payslips"
        ? mode === "add-missing"
          ? replacePlaceholders(i18n.payslips.text.missing_title, {
              "{month}": formatMonth(batch.startOn),
            })
          : i18n.payslips.text.month_title
        : undefined;

  return (
    <GeneratePayslipsStep
      closeTo={mode === "add-missing" ? batchTo : payslipsPath({ organizationId })}
      title={
        mode === "add-missing"
          ? i18n.payslips.action.add_missing_payslips
          : i18n.payslips.action.create
      }
      current={current}
      withRates={withRates}
      intro={intro}
    >
      {processing && <DraftJobState batchId={batch.id} jobId={jobId} onDone={onDone} />}

      {succeeded && <GeneratePayslipsSucceeded batchTo={batchTo} />}

      {failed && (
        <ViewTransition>
          <GeneratePayslipsFailed reason={jobState.reason} />
        </ViewTransition>
      )}

      {current === "rates" && nonNullish(missingRates) && (
        <GeneratePayslipsAction batch={batch} mode={mode} onDrafted={onDrafted}>
          <ExchangeRatesFields currencies={missingRates} />
        </GeneratePayslipsAction>
      )}

      {current === "payslips" && (
        <GeneratePayslipsAction batch={batch} mode={mode} onDrafted={onDrafted}>
          <BatchMonthFields batch={batch} />
        </GeneratePayslipsAction>
      )}
    </GeneratePayslipsStep>
  );
};

const GeneratePayslipsAction = ({
  batch,
  mode,
  onDrafted,
  children,
}: {
  batch: Batch;
  mode: "generate" | "add-missing";
  onDrafted: (next: DraftPayslipsResponse) => void;
  children: React.ReactNode;
}) => {
  const { i18n } = useI18n();

  const generateAction = useActionWithNotifyError<DraftPayslipsResponse>({
    action: (mode === "add-missing"
      ? buildUseAddMissingPayslipsAction
      : buildUseGeneratePayslipsAction)({ batchId: batch.id }),
    errorMsg: i18n.payslips.toast.create_error,
  });

  const [, onAction, pending] = useActionState<FormState<DraftPayslipsResponse>, FormData>(
    async (prevState, formData) => {
      const next = await generateAction(prevState, formData);

      if (next.name === "ready") {
        onDrafted(next.result);
      }

      return next;
    },
    INIT_FORM_STATE,
  );

  return (
    <GeneratePayslipsForm onAction={onAction} pending={pending}>
      {children}
    </GeneratePayslipsForm>
  );
};

const GeneratePayslipsFailed = ({ reason }: { reason: Option<string> }) => {
  const { i18n } = useI18n();

  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>{i18n.payslips.text.failed}</AlertTitle>
      {nonNullish(reason) && <AlertDescription>{reason}</AlertDescription>}
    </Alert>
  );
};

const GeneratePayslipsSucceeded = ({ batchTo }: { batchTo: string }) => {
  const { i18n } = useI18n();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-24 text-center">
      <ViewTransition>
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {i18n.payslips.text.generated}
          <Check className="size-4" />
        </h2>
      </ViewTransition>

      <Button
        nativeButton={false}
        render={<Link to={batchTo} />}
        {...testId(testIds.batches.openGenerated)}
      >
        {i18n.core.action.open}
      </Button>
    </div>
  );
};
