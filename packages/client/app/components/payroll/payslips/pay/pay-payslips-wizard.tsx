import { startTransition, useActionState, useCallback, useState, ViewTransition } from "react";
import { Link, Navigate } from "react-router";
import { Check, CircleAlert } from "lucide-react";
import { isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchStatus, PayslipStatus } from "@usenullish/nullish-schema/db";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUsePayPayslipsAction } from "~/context/form/pay-payslips.form";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { Amount } from "~/components/core/amount";
import { CurrencyFields } from "~/components/core/currency-fields";
import { Pagination } from "~/components/core/pagination";
import { PayslipPaymentFields } from "~/components/payroll/payslips/pay/payslip-payment-fields";
import { PayPayslipsJobState } from "~/components/payroll/payslips/pay/pay-payslips-job-state";
import { payslipsPath } from "~/components/payroll/payslips/generate/generate-payslips-step";
import { WizardLayout } from "~/components/layout/wizard-layout";
import { WizardProgress } from "~/components/layout/wizard-progress";
import { Alert, AlertDescription, AlertTitle } from "~/ui/components/alert";
import { Button } from "~/ui/components/button";
import { Checkbox } from "~/ui/components/checkbox";
import { Field, FieldGroup } from "~/ui/components/field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { useAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { cn } from "cn";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { PayrollPath } from "~/navigation";
import { PAY_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import { PAY_PAYSLIPS_PAGINATION } from "~/context/constants/payslips.constants";

type Batch = Api["Batches"]["Client"]["Batch"];
type PayslipSummary = Api["PayslipSummaries"]["Client"]["PayslipSummary"];
type PayslipId = PayslipSummary["payslip"]["id"];
type BankRelations = Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
type PayPayslipsResponse = Api["BatchesPay"]["Client"]["PayPayslipsResponse"];
type JobState = Api["BatchesPay"]["Client"]["PayPayslipsJobStateResponse"];

const PAY_PAYSLIPS_STEPS = ["payment", "payslips", "processing", "result"] as const;

type Step = Exclude<(typeof PAY_PAYSLIPS_STEPS)[number], "processing" | "result">;

export const PayPayslipsWizard = ({
  organizationId,
  batch,
  payslipSummaries,
  bankRelations,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  batch: Batch;
  payslipSummaries: PayslipSummary[];
  bankRelations: BankRelations;
}) => {
  const { i18n } = useI18n();
  const canWrite = useCanWrite({ organizationId });

  const [step, setStep] = useState<Step>("payment");
  const [queued, setQueued] = useState<Option<PayPayslipsResponse>>(undefined);
  const [jobState, setJobState] = useState<Option<JobState>>(undefined);

  const onStep = (next: Step) => startTransition(() => setStep(next));

  const onQueued = (next: PayPayslipsResponse) => startTransition(() => setQueued(next));

  const onDone = useCallback((state: JobState) => startTransition(() => setJobState(state)), []);

  const batchTo = PayrollPath.create({ organizationId }).to({ path: `/payslips/${batch.id}` });

  if (!canWrite) {
    return <Navigate to={payslipsPath({ organizationId })} replace />;
  }

  if (isNullish(queued) && batch.status !== BatchStatus.ISSUED) {
    return <Navigate to={batchTo} replace />;
  }

  const processing = nonNullish(queued) && isNullish(jobState);
  const succeeded = jobState?.status === "completed";
  const failed = jobState?.status === "failed";

  const current = processing ? "processing" : succeeded ? "result" : step;

  const labels = {
    payment: i18n.payslips.wizard.payment,
    payslips: i18n.payslips.wizard.payslips,
    processing: i18n.payslips.wizard.booking,
    result: i18n.payslips.wizard.result,
  };

  return (
    <WizardLayout title={i18n.payslips.action.pay} closeTo={batchTo}>
      <WizardProgress
        current={current}
        steps={PAY_PAYSLIPS_STEPS.map((key) => ({ key, label: labels[key] }))}
      />

      {(current === "payment" || current === "payslips") && (
        <PayPayslipsAction
          batch={batch}
          step={step}
          payslipSummaries={payslipSummaries.filter(
            ({ payslip }) => payslip.status === PayslipStatus.ISSUED,
          )}
          bankRelations={bankRelations}
          onStep={onStep}
          onQueued={onQueued}
        />
      )}

      {processing && (
        <PayPayslipsJobState batchId={batch.id} jobId={queued.jobId} onDone={onDone} />
      )}

      {succeeded && <PayPayslipsSucceeded batchTo={batchTo} />}

      {failed && (
        <ViewTransition>
          <PayPayslipsFailed reason={jobState.reason} />
        </ViewTransition>
      )}
    </WizardLayout>
  );
};

const PayPayslipsAction = ({
  batch,
  step,
  payslipSummaries,
  bankRelations,
  onStep,
  onQueued,
}: {
  batch: Batch;
  step: Step;
  payslipSummaries: PayslipSummary[];
  bankRelations: BankRelations;
  onStep: (next: Step) => void;
  onQueued: (next: PayPayslipsResponse) => void;
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();
  const accountingSettings = useAccountingSettings();

  const [currency, setCurrency] = useState<Option<string>>(accountingSettings?.baseCurrency);

  const rows = payslipSummaries.filter(({ payslip }) => payslip.currency === currency);

  const [selection, setSelection] = useState<ReadonlyMap<PayslipId, PayslipSummary>>(
    () => new Map(),
  );

  const selected = [...selection.values()].filter(({ payslip }) => payslip.currency === currency);

  const isSelected = ({ payslip: { id } }: PayslipSummary) => selection.has(id);

  const allSelected = rows.length > 0 && rows.every(isSelected);
  const someSelected = rows.some(isSelected);

  const toggle = (summary: PayslipSummary) =>
    setSelection((current) => {
      const next = new Map(current);
      if (next.has(summary.payslip.id)) {
        next.delete(summary.payslip.id);
      } else {
        next.set(summary.payslip.id, summary);
      }
      return next;
    });

  const toggleAll = (checked: boolean) =>
    setSelection((current) => {
      const next = new Map(current);
      rows.forEach((summary) =>
        checked ? next.set(summary.payslip.id, summary) : next.delete(summary.payslip.id),
      );
      return next;
    });

  const toPay = selected.reduce((total, { aggregates }) => total + aggregates.toPayAmount, 0n);

  const payAction = useActionWithNotifyError<PayPayslipsResponse>({
    action: buildUsePayPayslipsAction({ batchId: batch.id }),
    errorMsg: i18n.payslips.toast.pay_error,
  });

  const [, onAction, pending] = useActionState<FormState<PayPayslipsResponse>, FormData>(
    async (prevState, formData) => {
      const next = await payAction(prevState, formData);

      if (next.name === "ready") {
        onQueued(next.result);
      }

      return next;
    },
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })}>
      <FieldGroup className={cn(step !== "payment" && "hidden")}>
        <PayslipPaymentFields bankRelations={bankRelations} />

        <CurrencyFields onCurrencyChange={setCurrency} />

        <Field>
          <Button type="button" disabled={isNullish(currency)} onClick={() => onStep("payslips")}>
            {i18n.core.action.next}
          </Button>
        </Field>
      </FieldGroup>

      <FieldGroup className={cn(step !== "payslips" && "hidden")}>
        <div className="flex flex-col gap-1">
          <p className="text-xs text-foreground">
            {replacePlaceholders(i18n.payslips.text.pay_payslips_title, {
              "{month}": formatMonth(batch.startOn),
            })}
          </p>
          {nonNullish(currency) && (
            <p className="text-xs text-muted-foreground">
              {replacePlaceholders(i18n.payslips.text.selected, {
                "{count}": `${selected.length}`,
              })}
              {" · "}
              <Amount amount={toPay} currencyCode={currency} /> {i18n.payslips.text.to_pay}
            </p>
          )}
        </div>

        {selected.map(({ payslip: { id } }) => (
          <input key={id} type="hidden" name="payslipIds" value={id} />
        ))}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-px">
                <Checkbox
                  checked={allSelected}
                  indeterminate={someSelected && !allSelected}
                  onCheckedChange={toggleAll}
                />
              </TableHead>
              <TableHead>{i18n.payslips.label.employee}</TableHead>
              <TableHead className="text-right">{i18n.payslips.label.to_pay}</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {rows.map((summary) => {
              const { payslip, employee, aggregates } = summary;
              const checked = isSelected(summary);

              return (
                <TableRow key={payslip.id} data-state={checked ? "selected" : undefined}>
                  <TableCell className="w-px">
                    <Checkbox checked={checked} onCheckedChange={() => toggle(summary)} />
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {employee.firstName} {employee.lastName}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <Amount amount={aggregates.toPayAmount} currencyCode={payslip.currency} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        <Pagination count={payslipSummaries.length} defaultLimit={PAY_PAYSLIPS_PAGINATION} />

        <Field orientation="horizontal">
          <Button
            type="submit"
            disabled={pending || selected.length === 0 || selected.length > PAY_PAYSLIPS_MAX}
          >
            {pending ? i18n.payslips.state.paying : i18n.payslips.action.pay}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onStep("payment")}
          >
            {i18n.core.action.back}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};

const PayPayslipsFailed = ({ reason }: { reason: Option<string> }) => {
  const { i18n } = useI18n();

  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertTitle>{i18n.payslips.text.pay_failed}</AlertTitle>
      {nonNullish(reason) && <AlertDescription>{reason}</AlertDescription>}
    </Alert>
  );
};

const PayPayslipsSucceeded = ({ batchTo }: { batchTo: string }) => {
  const { i18n } = useI18n();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-24 text-center">
      <ViewTransition>
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {i18n.payslips.text.paid}
          <Check className="size-4" />
        </h2>
      </ViewTransition>

      <Button nativeButton={false} render={<Link to={batchTo} />}>
        {i18n.core.action.open}
      </Button>
    </div>
  );
};
