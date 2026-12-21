import { useActionState } from "react";
import { DocumentType } from "@usenullish/nullish-schema/db";
import { PdfOutput } from "@usenullish/nullish-schema/jobs";
import type { Api } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUsePdfPayslipsAction } from "~/context/form/pdf-payslips.form";
import { PdfTemplateFields } from "~/components/core/pdf-template-fields";
import { PrintPayslipJobState } from "~/components/payroll/payslips/print/print-payslip-job-state";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { useOrganization } from "~/context/contexts/organization.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const PrintPayslip = ({
  payslipSummary: { payslip, employee },
  templates,
  contents,
}: {
  payslipSummary: Api["PayslipSummaries"]["Client"]["PayslipSummary"];
  templates: Api["DocumentTemplates"]["Client"]["GetDocumentTemplatesResponse"]["data"];
  contents: Api["TemplateContents"]["Client"]["GetTemplateContentsResponse"]["data"];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const generateAction = useActionWithNotifyError({
    action: buildUsePdfPayslipsAction({ batchId: payslip.batchId }),
    errorMsg: i18n.payslips.toast.print_error,
  });

  const [state, onAction, pending] = useActionState<
    FormState<Api["BatchesPdf"]["Client"]["PdfPayslipsResponse"]>,
    FormData
  >(generateAction, INIT_FORM_STATE);

  if (state.name === "ready") {
    return <PrintPayslipJobState batchId={payslip.batchId} jobId={state.result.jobId} />;
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="payslipIds" value={payslip.id} />
      <input type="hidden" name="output" value={PdfOutput.Joined} />

      <FieldGroup>
        <PdfTemplateFields
          type={DocumentType.PAYSLIP}
          templates={templates}
          contents={contents}
          language={employee.language ?? organization.language ?? i18n.lang}
        />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.payslips.submitPrint)}>
            {pending ? i18n.payslips.state.printing : i18n.payslips.action.print}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
