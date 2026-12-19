import { startTransition, useActionState, useCallback, useRef, useState } from "react";
import { isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { PAY_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUsePayPayslipsAction } from "~/context/form/pay-payslips.form";
import { Amount } from "~/components/core/amount";
import { CurrencyFields } from "~/components/core/currency-fields";
import { JobWizardDialog } from "~/components/layout/job-wizard-dialog";
import { PayslipPaymentFields } from "~/components/payroll/payslips/pay/payslip-payment-fields";
import { PayPayslipsJobState } from "~/components/payroll/payslips/pay/pay-payslips-job-state";
import { Button } from "~/ui/components/button";
import { DialogClose, DialogFooter } from "~/ui/components/dialog";
import { FieldGroup } from "~/ui/components/field";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type Batch = Api["Batches"]["Client"]["Batch"];
type PayslipSummary = Api["PayslipSummaries"]["Client"]["PayslipSummary"];
type BankRelations = Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
type PayPayslipsResponse = Api["BatchesPay"]["Client"]["PayPayslipsResponse"];
type JobState = Api["BatchesPay"]["Client"]["PayPayslipsJobStateResponse"];

const PAY_PAYSLIPS_STEPS = ["payment", "booking", "result"] as const;

export const PayPayslips = ({
  batch,
  payslipSummaries,
  bankRelations,
  open,
  onOpenChange,
  onPaid,
}: {
  batch: Batch;
  payslipSummaries: PayslipSummary[];
  bankRelations: BankRelations;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPaid: () => void;
}) => {
  const { i18n } = useI18n();

  const [queued, setQueued] = useState<Option<PayPayslipsResponse>>(undefined);
  const [jobState, setJobState] = useState<Option<JobState>>(undefined);

  const currencies = [...new Set(payslipSummaries.map(({ payslip }) => payslip.currency))];

  const [currency] = currencies;

  const toPay = payslipSummaries.reduce(
    (total, { aggregates }) => total + aggregates.toPayAmount,
    0n,
  );

  const onDone = useCallback(
    (state: JobState) =>
      startTransition(() => {
        setJobState(state);

        if (state.status === "completed") {
          onPaid();
        }
      }),
    [onPaid],
  );

  const payAction = useActionWithNotifyError<PayPayslipsResponse>({
    action: buildUsePayPayslipsAction({ batchId: batch.id }),
    errorMsg: i18n.payslips.toast.pay_error,
  });

  const [, onAction, pending] = useActionState<FormState<PayPayslipsResponse>, FormData>(
    async (prevState, formData) => {
      const next = await payAction(prevState, formData);

      if (next.name === "ready") {
        startTransition(() => setQueued(next.result));
      }

      return next;
    },
    INIT_FORM_STATE,
  );

  const onOpenChangeAndReset = (next: boolean) => {
    onOpenChange(next);

    if (!next) {
      startTransition(() => {
        setQueued(undefined);
        setJobState(undefined);
      });
    }
  };

  const processing = nonNullish(queued) && isNullish(jobState);

  const empty = payslipSummaries.length === 0 || currencies.length !== 1;

  const submitRef = useRef<HTMLButtonElement>(null);

  const current = processing ? "booking" : nonNullish(jobState) ? "result" : "payment";

  const labels = {
    payment: i18n.payslips.wizard.payment,
    booking: i18n.payslips.wizard.booking,
    result: i18n.payslips.wizard.result,
  };

  const steps = PAY_PAYSLIPS_STEPS.map((key) => ({ key, label: labels[key] }));

  const description =
    payslipSummaries.length === 0
      ? i18n.payslips.text.no_selection
      : currencies.length !== 1
        ? i18n.payslips.text.mixed_currencies
        : i18n.payslips.text.pay_selected_description;

  return (
    <JobWizardDialog
      open={open}
      onOpenChange={onOpenChangeAndReset}
      initialFocus={submitRef}
      steps={steps}
      current={current}
      empty={empty}
      title={i18n.payslips.text.pay_selected_title}
      description={description}
      queued={queued}
      jobState={({ jobId }) => (
        <PayPayslipsJobState batchId={batch.id} jobId={jobId} onDone={onDone} />
      )}
      result={jobState}
      succeeded={i18n.payslips.text.paid}
      failed={i18n.payslips.text.pay_failed}
    >
      <form onSubmit={buildFormSubmit({ onAction })}>
        <FieldGroup>
          {payslipSummaries.map(({ payslip: { id } }) => (
            <input key={id} type="hidden" name="payslipIds" value={id} />
          ))}

          {!empty && (
            <>
              <PayslipPaymentFields bankRelations={bankRelations} />

              <CurrencyFields key={currency} defaultCurrency={currency} />

              <p className="text-xs text-muted-foreground">
                {replacePlaceholders(
                  payslipSummaries.length === 1
                    ? i18n.payslips.text.selected_payslip
                    : i18n.payslips.text.selected_payslips,
                  {
                    "{count}": `${payslipSummaries.length}`,
                  },
                )}
                {" · "}
                <Amount amount={toPay} currencyCode={currency} /> {i18n.payslips.text.to_pay}
              </p>
            </>
          )}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>
              {i18n.core.action.cancel}
            </DialogClose>
            <Button
              ref={submitRef}
              type="submit"
              disabled={pending || empty || payslipSummaries.length > PAY_PAYSLIPS_MAX}
              {...testId(testIds.batches.submitPay)}
            >
              {pending ? i18n.payslips.state.paying : i18n.payslips.action.pay}
            </Button>
          </DialogFooter>
        </FieldGroup>
      </form>
    </JobWizardDialog>
  );
};
