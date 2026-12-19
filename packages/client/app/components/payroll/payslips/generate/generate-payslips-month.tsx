import { useActionState } from "react";
import { Navigate, useNavigate } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewBatchAction } from "~/context/form/new-batch.form";
import { buildUseGeneratePayslipsAction } from "~/context/form/generate-payslips.form";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { BatchMonthFields } from "~/components/payroll/payslips/generate/batch-month-fields";
import { GeneratePayslipsForm } from "~/components/payroll/payslips/generate/generate-payslips-form";
import {
  GeneratePayslipsStep,
  generatePayslipsPath,
  payslipsPath,
} from "~/components/payroll/payslips/generate/generate-payslips-step";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { useNotify } from "~/kit/notifications/notify.hook";

type CreateBatchResponse = Api["Batches"]["Client"]["CreateBatchResponse"];

export const GeneratePayslipsMonth = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();
  const navigate = useNavigate();
  const { notifyError } = useNotify();
  const canWrite = useCanWrite({ organizationId });

  const newBatchAction = useActionWithNotifyError<CreateBatchResponse>({
    action: buildUseNewBatchAction({ organizationId }),
    errorMsg: i18n.payslips.toast.batch_error,
  });

  const [, onAction, pending] = useActionState<FormState<CreateBatchResponse>, FormData>(
    async (prevState, formData) => {
      const created = await newBatchAction(prevState, formData);

      if (created.name !== "ready") {
        return created;
      }

      const batchId = created.result.batch.id;

      const drafted = await buildUseGeneratePayslipsAction({ batchId })(INIT_FORM_STATE, formData);

      if (drafted.name === "error") {
        notifyError({ msg: i18n.payslips.toast.create_error, detail: drafted.err });
      }

      await navigate(generatePayslipsPath({ organizationId, batchId }), {
        state: drafted.name === "ready" ? drafted.result : undefined,
      });

      return created;
    },
    INIT_FORM_STATE,
  );

  if (!canWrite) {
    return <Navigate to={payslipsPath({ organizationId })} replace />;
  }

  return (
    <GeneratePayslipsStep
      closeTo={payslipsPath({ organizationId })}
      title={i18n.payslips.action.create}
      current="payslips"
      withRates={false}
      intro={i18n.payslips.text.month_title}
    >
      <GeneratePayslipsForm onAction={onAction} pending={pending}>
        <BatchMonthFields />
      </GeneratePayslipsForm>
    </GeneratePayslipsStep>
  );
};
