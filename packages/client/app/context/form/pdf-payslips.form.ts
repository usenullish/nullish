import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import type { FormAction } from "~/context/form/form";
import { readPdfTemplate } from "~/context/form/pdf-template.form";
import { BatchesService } from "~/lib/services/batches.services";

type PdfPayslipsResponse = Api["BatchesPdf"]["Client"]["PdfPayslipsResponse"];

interface SubmitPdfPayslipsArgs {
  formData: FormData;
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
}

export const buildUsePdfPayslipsAction = ({
  batchId,
}: Pick<SubmitPdfPayslipsArgs, "batchId">): FormAction<PdfPayslipsResponse> => {
  const usePdfPayslipsAction: FormAction<PdfPayslipsResponse> = async ({ formData }) => {
    const result = await submitGeneratePdfPayslips({ formData, batchId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return usePdfPayslipsAction;
};

const submitGeneratePdfPayslips = async ({
  formData,
  batchId,
}: SubmitPdfPayslipsArgs): Promise<Result<PdfPayslipsResponse>> => {
  const values = ApiSchema.BatchesPdf.GeneratePdfPayslipsRequestSchema.parse({
    payslipIds: formData.getAll("payslipIds"),
    template: readPdfTemplate(formData),
    output: formData.get("output"),
  });

  return await BatchesService.create().generatePdf({ batchId, values });
};
