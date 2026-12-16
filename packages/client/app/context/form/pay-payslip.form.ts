import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { emptyStringToNull, type Result } from "@usenullish/nullish-common";
import * as z from "zod";
import { PayslipsService } from "~/lib/services/payslips.services";

interface SubmitPayslipArgs {
  formData: FormData;
  payslipId: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["id"];
}

export const buildUsePayPayslipAction = ({
  payslipId,
}: Pick<SubmitPayslipArgs, "payslipId">): UseActionStateFn => {
  const usePayPayslipAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitPayPayslip({ formData, payslipId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return usePayPayslipAction;
};

const FormPayPayslipArgsSchema = ApiSchema.PayslipsPay.PayPayslipRequestSchema.extend({
  exchangeRate: z.coerce.number(),
  validOn: emptyStringToNull(z.coerce.date().nullable()),
  bankRelationId: emptyStringToNull(
    ApiSchema.PayslipsPay.PayPayslipRequestSchema.shape.bankRelationId,
  ),
});

const submitPayPayslip = async ({
  formData,
  payslipId,
}: SubmitPayslipArgs): Promise<Result<Api["PayslipsPay"]["Client"]["PayPayslipResponse"]>> => {
  const payment = FormPayPayslipArgsSchema.parse({
    exchangeRate: formData.get("exchangeRate"),
    currency: formData.get("currency"),
    validOn: formData.get("validOn"),
    bankRelationId: formData.get("bankRelationId"),
  });

  return await PayslipsService.create().pay({ payslipId, payment });
};
