import type { FormAction } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { emptyStringToNull, type Result } from "@usenullish/nullish-common";
import * as z from "zod";
import { BatchesService } from "~/lib/services/batches.services";

type PayPayslipsResponse = Api["BatchesPay"]["Client"]["PayPayslipsResponse"];

interface SubmitPayslipsArgs {
  formData: FormData;
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
}

export const buildUsePayPayslipsAction = ({
  batchId,
}: Pick<SubmitPayslipsArgs, "batchId">): FormAction<PayPayslipsResponse> => {
  const usePayPayslipsAction: FormAction<PayPayslipsResponse> = async ({ formData }) => {
    const result = await submitPayPayslips({ formData, batchId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return usePayPayslipsAction;
};

const FormPayPayslipsArgsSchema = ApiSchema.BatchesPay.PayPayslipsRequestSchema.extend({
  exchangeRate: z.coerce.number(),
  validOn: emptyStringToNull(z.coerce.date().nullable()),
  bankRelationId: emptyStringToNull(
    ApiSchema.BatchesPay.PayPayslipsRequestSchema.shape.bankRelationId,
  ),
});

const submitPayPayslips = async ({
  formData,
  batchId,
}: SubmitPayslipsArgs): Promise<Result<PayPayslipsResponse>> => {
  const payment = FormPayPayslipsArgsSchema.parse({
    payslipIds: formData.getAll("payslipIds"),
    exchangeRate: formData.get("exchangeRate"),
    currency: formData.get("currency"),
    validOn: formData.get("validOn"),
    bankRelationId: formData.get("bankRelationId"),
  });

  return await BatchesService.create().pay({ batchId, payment });
};
