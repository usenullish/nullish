import { useActionState } from "react";
import { PdfOutput } from "@usenullish/nullish-schema/jobs";
import type { Api } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUsePdfSalaryCertificatesAction } from "~/context/form/pdf-salary-certificates.form";
import { PdfSalaryCertificateJobState } from "~/components/payroll/employees/certificates/generate/pdf-salary-certificate-job-state";
import { PdfSalaryCertificatesFields } from "~/components/payroll/employees/certificates/generate/pdf-salary-certificates-fields";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const PdfSalaryCertificate = ({
  organizationId,
  employeeId,
  year,
  contacts,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employeeId: Api["Employees"]["Client"]["Employee"]["id"];
  year: number;
  contacts: Api["OrganizationContacts"]["Client"]["OrganizationContact"][];
}) => {
  const { i18n } = useI18n();

  const generateAction = useActionWithNotifyError({
    action: buildUsePdfSalaryCertificatesAction({
      orgId: organizationId,
      year,
      employeeIds: [employeeId],
    }),
    errorMsg: i18n.salary_certificates.toast.print_error,
  });

  const [state, onAction, pending] = useActionState<
    FormState<Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"]>,
    FormData
  >(generateAction, INIT_FORM_STATE);

  if (state.name === "ready") {
    return (
      <PdfSalaryCertificateJobState organizationId={organizationId} jobId={state.result.jobId} />
    );
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="output" value={PdfOutput.Joined} />

      <FieldGroup>
        <PdfSalaryCertificatesFields contacts={contacts} />

        <Field>
          <Button
            type="submit"
            disabled={pending}
            {...testId(testIds.salaryCertificates.submitPrint)}
          >
            {pending
              ? i18n.salary_certificates.state.printing
              : i18n.salary_certificates.action.print}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
