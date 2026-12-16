import type { Api } from "@usenullish/nullish-schema/server";
import { useActionState } from "react";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUsePayPayslipAction } from "~/context/form/pay-payslip.form";
import { PayPayslipForm } from "~/components/payroll/payslips/pay/pay-payslip-form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";

export const PayPayslip = ({
  payslipSummary,
  payslipPath,
  bankRelations,
}: {
  payslipSummary: Api["PayslipSummaries"]["Client"]["PayslipSummary"];
  payslipPath: string;
  bankRelations: Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
}) => {
  const { i18n } = useI18n();

  const payWithNotifyErrorAction = useActionWithNotifyError({
    action: buildUsePayPayslipAction({ payslipId: payslipSummary.payslip.id }),
    errorMsg: i18n.payslips.toast.pay_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    payWithNotifyErrorAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return <Navigate to={payslipPath} />;
  }

  return (
    <PayPayslipForm
      payslipSummary={payslipSummary}
      bankRelations={bankRelations}
      onAction={onAction}
      pending={pending}
    />
  );
};
