import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import type { UseActionStateFn } from "~/context/form/form";
import { SalaryCertificatesService } from "~/lib/services/salary-certificates.services";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";

type PdfSalaryCertificatesResponse =
  Api["SalaryCertificatesPdf"]["Client"]["PdfSalaryCertificatesResponse"];

type SubmitPdfSalaryCertificatesArgs = {
  formData: FormData;
} & ApiOrganizationsWritableArgs &
  Pick<
    Api["SalaryCertificatesPdf"]["Client"]["GeneratePdfSalaryCertificatesBody"],
    "year" | "employeeIds"
  >;

export const buildUsePdfSalaryCertificatesAction = ({
  orgId,
  year,
  employeeIds,
}: Omit<
  SubmitPdfSalaryCertificatesArgs,
  "formData"
>): UseActionStateFn<PdfSalaryCertificatesResponse> => {
  const usePdfSalaryCertificatesAction: UseActionStateFn<PdfSalaryCertificatesResponse> = async (
    _prevState,
    formData,
  ) => {
    const result = await submitGeneratePdfSalaryCertificates({
      formData,
      orgId,
      year,
      employeeIds,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return usePdfSalaryCertificatesAction;
};

const submitGeneratePdfSalaryCertificates = async ({
  formData,
  orgId,
  year,
  employeeIds,
}: SubmitPdfSalaryCertificatesArgs): Promise<Result<PdfSalaryCertificatesResponse>> => {
  const values = ApiSchema.SalaryCertificatesPdf.GeneratePdfSalaryCertificatesRequestSchema.parse({
    year,
    employeeIds,
    contactId: formData.get("contactId"),
    language: formData.get("language"),
    output: formData.get("output"),
  });

  return await SalaryCertificatesService.create().generatePdf({ orgId, values });
};
