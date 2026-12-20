import { startTransition, useActionState, useCallback, useId, useRef, useState } from "react";
import { isNullish, nonNullish, type Nullable, type Option } from "@usenullish/nullish-common";
import { DocumentType } from "@usenullish/nullish-schema/db";
import { PdfOutput } from "@usenullish/nullish-schema/jobs";
import type { Api } from "@usenullish/nullish-schema/server";
import { PDF_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUsePdfPayslipsAction } from "~/context/form/pdf-payslips.form";
import { PdfTemplateFields } from "~/components/core/pdf-template-fields";
import { JobWizardDialog } from "~/components/layout/job-wizard-dialog";
import { DownloadPayslips } from "~/components/payroll/payslips/print/download-payslips";
import { PrintPayslipsJobState } from "~/components/payroll/payslips/print/print-payslips-job-state";
import { Button } from "~/ui/components/button";
import { DialogClose, DialogFooter } from "~/ui/components/dialog";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useOrganization } from "~/context/contexts/organization.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type PdfPayslipsResponse = Api["BatchesPdf"]["Client"]["PdfPayslipsResponse"];
type JobState = Api["BatchesPdf"]["Client"]["PdfPayslipsJobStateResponse"];

const PRINT_PAYSLIPS_STEPS = ["template", "printing", "result"] as const;

export const PrintPayslips = ({
  batch,
  payslipIds,
  templates,
  contents,
  open,
  onOpenChange,
  onPrinted,
}: {
  batch: Api["Batches"]["Client"]["Batch"];
  payslipIds: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["id"][];
  templates: Api["DocumentTemplates"]["Client"]["GetDocumentTemplatesResponse"]["data"];
  contents: Api["TemplateContents"]["Client"]["GetTemplateContentsResponse"]["data"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPrinted: () => void;
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const outputId = useId();

  const [output, setOutput] = useState<PdfOutput>(PdfOutput.Joined);
  const [queued, setQueued] = useState<Option<PdfPayslipsResponse>>(undefined);
  const [jobState, setJobState] = useState<Option<JobState>>(undefined);

  const outputs = Object.values(PdfOutput).map((value) => ({
    value,
    label: i18n.payslips.output[value],
  }));

  const onDone = useCallback((state: JobState) => startTransition(() => setJobState(state)), []);

  const generateAction = useActionWithNotifyError<PdfPayslipsResponse>({
    action: buildUsePdfPayslipsAction({ batchId: batch.id }),
    errorMsg: i18n.payslips.toast.print_selected_error,
  });

  const [, onAction, pending] = useActionState<FormState<PdfPayslipsResponse>, FormData>(
    async (prevState, formData) => {
      const next = await generateAction(prevState, formData);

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
      if (jobState?.status === "completed") {
        onPrinted();
      }

      startTransition(() => {
        setQueued(undefined);
        setJobState(undefined);
      });
    }
  };

  const processing = nonNullish(queued) && isNullish(jobState);

  const empty = payslipIds.length === 0;

  const submitRef = useRef<HTMLButtonElement>(null);

  const current = processing ? "printing" : nonNullish(jobState) ? "result" : "template";

  const labels = {
    template: i18n.payslips.wizard.template,
    printing: i18n.payslips.wizard.printing,
    result: i18n.payslips.wizard.result,
  };

  const steps = PRINT_PAYSLIPS_STEPS.map((key) => ({ key, label: labels[key] }));

  return (
    <JobWizardDialog
      open={open}
      onOpenChange={onOpenChangeAndReset}
      initialFocus={submitRef}
      steps={steps}
      current={current}
      empty={empty}
      title={i18n.payslips.text.print_selected_title}
      description={
        empty
          ? i18n.payslips.text.no_selection_print
          : replacePlaceholders(
              payslipIds.length === 1
                ? i18n.payslips.text.selected_payslip
                : i18n.payslips.text.selected_payslips,
              { "{count}": `${payslipIds.length}` },
            )
      }
      queued={queued}
      jobState={({ jobId }) => (
        <PrintPayslipsJobState batchId={batch.id} jobId={jobId} onDone={onDone} />
      )}
      result={jobState}
      succeeded={i18n.payslips.text.printed_selected}
      failed={i18n.payslips.text.print_selected_failed}
      action={
        jobState?.status === "completed" && (
          <DownloadPayslips
            batchId={batch.id}
            documentId={jobState.result.documentId}
            output={output}
          />
        )
      }
    >
      <form onSubmit={buildFormSubmit({ onAction })}>
        <FieldGroup>
          {payslipIds.map((id) => (
            <input key={id} type="hidden" name="payslipIds" value={id} />
          ))}

          {!empty && (
            <>
              <PdfTemplateFields
                type={DocumentType.PAYSLIP}
                templates={templates}
                contents={contents}
                language={organization.language ?? i18n.lang}
              />

              <Field>
                <FieldLabel htmlFor={outputId}>{i18n.payslips.label.output}</FieldLabel>
                <Select
                  items={outputs}
                  name="output"
                  value={output}
                  onValueChange={(value: Nullable<PdfOutput>) =>
                    startTransition(() => setOutput(value ?? PdfOutput.Joined))
                  }
                  required
                >
                  <SelectTrigger id={outputId} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {outputs.map(({ value, label }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </>
          )}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={pending} />}>
              {i18n.core.action.cancel}
            </DialogClose>
            <Button
              ref={submitRef}
              type="submit"
              disabled={pending || empty || payslipIds.length > PDF_PAYSLIPS_MAX}
              {...testId(testIds.batches.submitPrint)}
            >
              {pending ? i18n.payslips.state.printing : i18n.payslips.action.print}
            </Button>
          </DialogFooter>
        </FieldGroup>
      </form>
    </JobWizardDialog>
  );
};
