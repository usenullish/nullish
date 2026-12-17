import { Check } from "lucide-react";
import {
  startTransition,
  useActionState,
  useCallback,
  useId,
  useRef,
  useState,
  ViewTransition,
} from "react";
import { isNullish, nonNullish, type Nullable, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import { ISSUE_SALARY_CERTIFICATES_MAX } from "@usenullish/nullish-schema/services";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseIssueSalaryCertificatesAction } from "~/context/form/issue-salary-certificates.form";
import { IssueSalaryCertificatesJobState } from "~/components/payroll/employees/list/issue-salary-certificates-job-state";
import { WizardProgress } from "~/components/layout/wizard-progress";
import { NOTIFICATION_ICONS } from "~/components/notifications/notification-icon";
import { NotificationLevel } from "~/kit/notifications/notifications.services";
import { cn } from "cn";
import { Button } from "~/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/ui/components/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "~/ui/components/field";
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

type EmployeeSummary = Api["EmployeeSummaries"]["Client"]["EmployeeSummary"];
type IssueSalaryCertificatesResponse =
  Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesResponse"];
type JobState =
  Api["SalaryCertificatesIssueJobs"]["Client"]["IssueSalaryCertificatesJobStateResponse"];

const ISSUE_SALARY_CERTIFICATES_STEPS = ["year", "issuing", "result"] as const;

export const IssueSalaryCertificates = ({
  organizationId,
  employeeSummaries,
  open,
  onOpenChange,
  onIssued,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employeeSummaries: EmployeeSummary[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIssued: () => void;
}) => {
  const { i18n } = useI18n();

  const yearId = useId();

  const draftYears = employeeSummaries.flatMap(({ certificates }) =>
    certificates
      .filter(({ status }) => status === SalaryCertificateStatus.DRAFT)
      .map(({ year }) => `${year}`),
  );

  const years = [...new Set(draftYears)].toSorted((a, b) => b.localeCompare(a));

  const [year, setYear] = useState<Nullable<string>>(null);
  const [queued, setQueued] = useState<Option<IssueSalaryCertificatesResponse>>(undefined);
  const [jobState, setJobState] = useState<Option<JobState>>(undefined);

  const selectedYear = year !== null && years.includes(year) ? year : (years[0] ?? null);

  const onDone = useCallback(
    (state: JobState) =>
      startTransition(() => {
        setJobState(state);

        if (state.status === "completed") {
          onIssued();
        }
      }),
    [onIssued],
  );

  const issueAction = useActionWithNotifyError<IssueSalaryCertificatesResponse>({
    action: buildUseIssueSalaryCertificatesAction({
      orgId: organizationId,
      year: Number(selectedYear),
      employeeIds: employeeSummaries.map(({ employee: { id } }) => id),
    }),
    errorMsg: i18n.salary_certificates.toast.issue_selected_error,
  });

  const [, onAction, pending] = useActionState<
    FormState<IssueSalaryCertificatesResponse>,
    FormData
  >(async (prevState, formData) => {
    const next = await issueAction(prevState, formData);

    if (next.name === "ready") {
      startTransition(() => setQueued(next.result));
    }

    return next;
  }, INIT_FORM_STATE);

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

  const empty = employeeSummaries.length === 0 || years.length === 0;

  const { Icon: FailedIcon, className: failedClassName } =
    NOTIFICATION_ICONS[NotificationLevel.ERROR];

  const submitRef = useRef<HTMLButtonElement>(null);

  const current = processing ? "issuing" : nonNullish(jobState) ? "result" : "year";

  const labels = {
    year: i18n.salary_certificates.label.year,
    issuing: i18n.salary_certificates.wizard.issuing,
    result: i18n.salary_certificates.wizard.result,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChangeAndReset}>
      <DialogContent className="sm:max-w-md" initialFocus={submitRef}>
        <FieldGroup>
          {(!empty || nonNullish(queued)) && (
            <WizardProgress
              className="mt-4 mb-2"
              current={current}
              steps={ISSUE_SALARY_CERTIFICATES_STEPS.map((key) => ({ key, label: labels[key] }))}
            />
          )}

          {isNullish(queued) && (
            <DialogHeader>
              <DialogTitle>{i18n.salary_certificates.text.issue_selected_title}</DialogTitle>
              <DialogDescription>
                {employeeSummaries.length === 0
                  ? i18n.salary_certificates.text.no_selection
                  : years.length === 0
                    ? i18n.salary_certificates.text.all_issued
                    : i18n.salary_certificates.text.issue_selected_description}
              </DialogDescription>
            </DialogHeader>
          )}

          {isNullish(queued) && (
            <form onSubmit={buildFormSubmit({ onAction })}>
              <FieldGroup>
                {!empty && (
                  <Field>
                    <FieldLabel htmlFor={yearId}>{i18n.salary_certificates.label.year}</FieldLabel>
                    <Select
                      items={years.map((value) => ({ value, label: value }))}
                      value={selectedYear}
                      onValueChange={(value: Nullable<string>) =>
                        startTransition(() => setYear(value))
                      }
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
                    <FieldDescription>
                      {replacePlaceholders(
                        employeeSummaries.length === 1
                          ? i18n.salary_certificates.text.selected_employee
                          : i18n.salary_certificates.text.selected_employees,
                        {
                          "{count}": `${employeeSummaries.length}`,
                        },
                      )}
                    </FieldDescription>
                  </Field>
                )}

                <DialogFooter>
                  <DialogClose render={<Button variant="outline" disabled={pending} />}>
                    {i18n.core.action.cancel}
                  </DialogClose>
                  <Button
                    ref={submitRef}
                    type="submit"
                    disabled={
                      pending ||
                      isNullish(selectedYear) ||
                      employeeSummaries.length > ISSUE_SALARY_CERTIFICATES_MAX
                    }
                  >
                    {pending
                      ? i18n.salary_certificates.state.issuing
                      : i18n.salary_certificates.action.issue}
                  </Button>
                </DialogFooter>
              </FieldGroup>
            </form>
          )}

          {nonNullish(queued) && (
            <div
              className={cn(
                "flex min-h-40 flex-col",
                jobState?.status !== "failed" && "justify-center",
              )}
            >
              {processing && (
                <IssueSalaryCertificatesJobState
                  organizationId={organizationId}
                  jobId={queued.jobId}
                  onDone={onDone}
                />
              )}

              {jobState?.status === "completed" && (
                <ViewTransition>
                  <p className="mx-auto flex max-w-xs items-center gap-2 font-medium">
                    {i18n.salary_certificates.text.issued_selected}
                    <Check className="size-4 shrink-0" />
                  </p>
                </ViewTransition>
              )}

              {jobState?.status === "failed" && (
                <ViewTransition>
                  <div className="flex gap-3">
                    <FailedIcon className={cn("mt-0.5 size-4 shrink-0", failedClassName)} />

                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <span className="font-medium">
                        {i18n.salary_certificates.text.issue_selected_failed}
                      </span>

                      {nonNullish(jobState.reason) && (
                        <span className="max-h-40 overflow-y-auto break-words">
                          {jobState.reason}
                        </span>
                      )}
                    </div>
                  </div>
                </ViewTransition>
              )}
            </div>
          )}

          {nonNullish(jobState) && (
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                {i18n.core.action.close}
              </DialogClose>
            </DialogFooter>
          )}
        </FieldGroup>
      </DialogContent>
    </Dialog>
  );
};
