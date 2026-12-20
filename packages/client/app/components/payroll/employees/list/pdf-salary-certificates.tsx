import { startTransition, useActionState, useCallback, useId, useRef, useState } from "react";
import { isNullish, nonNullish, type Nullable, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { PdfOutput } from "@usenullish/nullish-schema/jobs";
import { PDF_SALARY_CERTIFICATES_MAX } from "@usenullish/nullish-schema/services";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUsePdfSalaryCertificatesAction } from "~/context/form/pdf-salary-certificates.form";
import { PdfSalaryCertificatesJobState } from "~/components/payroll/employees/list/pdf-salary-certificates-job-state";
import { DownloadSalaryCertificates } from "~/components/payroll/employees/certificates/generate/download-salary-certificates";
import { PdfSalaryCertificatesFields } from "~/components/payroll/employees/certificates/generate/pdf-salary-certificates-fields";
import { AddPayrollContact } from "~/components/payroll/employees/certificates/add-payroll-contact";
import { JobWizardDialog } from "~/components/layout/job-wizard-dialog";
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
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type EmployeeSummary = Api["EmployeeSummaries"]["Client"]["EmployeeSummary"];
type PdfSalaryCertificatesResponse =
  Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"];
type JobState = Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesJobStateResponse"];

const PDF_SALARY_CERTIFICATES_STEPS = ["year", "printing", "result"] as const;

export const PdfSalaryCertificates = ({
  organizationId,
  employeeSummaries,
  contacts,
  open,
  onOpenChange,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employeeSummaries: EmployeeSummary[];
  contacts: Api["OrganizationContacts"]["Client"]["OrganizationContact"][];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  const yearId = useId();
  const outputId = useId();

  const certificateYears = employeeSummaries.flatMap(({ certificates }) =>
    certificates.map(({ year }) => `${year}`),
  );

  const years = [...new Set(certificateYears)].toSorted((a, b) => b.localeCompare(a));

  const [year, setYear] = useState<Nullable<string>>(null);
  const [output, setOutput] = useState<PdfOutput>(PdfOutput.Joined);
  const [queued, setQueued] = useState<Option<PdfSalaryCertificatesResponse>>(undefined);
  const [jobState, setJobState] = useState<Option<JobState>>(undefined);

  const selectedYear = year !== null && years.includes(year) ? year : (years[0] ?? null);

  const employeeIds = employeeSummaries
    .filter(({ certificates }) => certificates.some(({ year }) => `${year}` === selectedYear))
    .map(({ employee: { id } }) => id);

  const outputs = Object.values(PdfOutput).map((value) => ({
    value,
    label: i18n.salary_certificates.output[value],
  }));

  const onDone = useCallback((state: JobState) => startTransition(() => setJobState(state)), []);

  const generateAction = useActionWithNotifyError<PdfSalaryCertificatesResponse>({
    action: buildUsePdfSalaryCertificatesAction({
      orgId: organizationId,
      year: Number(selectedYear),
      employeeIds,
    }),
    errorMsg: i18n.salary_certificates.toast.print_selected_error,
  });

  const [, onAction, pending] = useActionState<FormState<PdfSalaryCertificatesResponse>, FormData>(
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
      startTransition(() => {
        setQueued(undefined);
        setJobState(undefined);
      });
    }
  };

  const processing = nonNullish(queued) && isNullish(jobState);

  const missingContact = years.length > 0 && contacts.length === 0;

  const empty = years.length === 0 || missingContact;

  const submitRef = useRef<HTMLButtonElement>(null);

  const current = processing ? "printing" : nonNullish(jobState) ? "result" : "year";

  const labels = {
    year: i18n.salary_certificates.label.year,
    printing: i18n.salary_certificates.wizard.printing,
    result: i18n.salary_certificates.wizard.result,
  };

  const steps = PDF_SALARY_CERTIFICATES_STEPS.map((key) => ({ key, label: labels[key] }));

  const description =
    employeeSummaries.length === 0
      ? i18n.salary_certificates.text.no_selection_print
      : years.length === 0
        ? i18n.salary_certificates.text.no_certificates
        : missingContact
          ? i18n.salary_certificates.text.no_contact
          : replacePlaceholders(
              employeeIds.length === 1
                ? i18n.salary_certificates.text.selected_certificate
                : i18n.salary_certificates.text.selected_certificates,
              { "{count}": `${employeeIds.length}` },
            );

  return (
    <JobWizardDialog
      open={open}
      onOpenChange={onOpenChangeAndReset}
      initialFocus={submitRef}
      steps={steps}
      current={current}
      empty={empty}
      title={i18n.salary_certificates.text.print_selected_title}
      description={description}
      queued={queued}
      jobState={({ jobId }) => (
        <PdfSalaryCertificatesJobState
          organizationId={organizationId}
          jobId={jobId}
          onDone={onDone}
        />
      )}
      result={jobState}
      succeeded={i18n.salary_certificates.text.printed_selected}
      failed={i18n.salary_certificates.text.print_selected_failed}
      action={
        jobState?.status === "completed" && (
          <DownloadSalaryCertificates
            organizationId={organizationId}
            documentId={jobState.result.documentId}
            output={output}
          />
        )
      }
    >
      <form onSubmit={buildFormSubmit({ onAction })}>
        <FieldGroup>
          {!empty && (
            <>
              <Field>
                <FieldLabel htmlFor={yearId}>{i18n.salary_certificates.label.year}</FieldLabel>
                <Select
                  items={years.map((value) => ({ value, label: value }))}
                  value={selectedYear}
                  onValueChange={(value: Nullable<string>) => startTransition(() => setYear(value))}
                  required
                >
                  <SelectTrigger id={yearId} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((value) => (
                      <SelectItem key={value} value={value}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <PdfSalaryCertificatesFields contacts={contacts} />

              <Field>
                <FieldLabel htmlFor={outputId}>{i18n.salary_certificates.label.output}</FieldLabel>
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
            {missingContact ? (
              <AddPayrollContact />
            ) : (
              <Button
                ref={submitRef}
                type="submit"
                disabled={pending || empty || employeeIds.length > PDF_SALARY_CERTIFICATES_MAX}
                {...testId(testIds.salaryCertificates.submitPrintSelected)}
              >
                {pending
                  ? i18n.salary_certificates.state.printing
                  : i18n.salary_certificates.action.print}
              </Button>
            )}
          </DialogFooter>
        </FieldGroup>
      </form>
    </JobWizardDialog>
  );
};
