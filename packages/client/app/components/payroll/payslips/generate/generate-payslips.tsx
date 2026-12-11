import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import {
  buildUseGeneratePayslipsAction,
  type GeneratePayslipsResult,
} from "~/context/form/generate-payslips.form";
import { GeneratePayslipsForm } from "~/components/payroll/payslips/generate/generate-payslips-form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";
import { JOB_ID_KEY } from "~/context/constants/payslips.constants";

export const GeneratePayslips = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const createAction = useActionWithNotifyError<GeneratePayslipsResult>({
    action: buildUseGeneratePayslipsAction({ organizationId }),
    errorMsg: i18n.payslips.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState<GeneratePayslipsResult>, FormData>(
    createAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    const { batchId, jobId } = state.result;

    return (
      <Navigate
        to={`${PayrollPath.create({ organizationId }).to({ path: `/payslips/${batchId}` })}?${JOB_ID_KEY}=${jobId}`}
      />
    );
  }

  return <GeneratePayslipsForm onAction={onAction} pending={pending} />;
};
