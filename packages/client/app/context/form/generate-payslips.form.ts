import type { UseActionStateFn } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchesService } from "~/lib/services/batches.services";
import { parseExchangeRates } from "~/context/form/batch-exchange-rates.form";
import * as z from "zod";

type OrganizationId = Api["Organizations"]["Client"]["Organization"]["id"];

export interface GeneratePayslipsResult {
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
  jobId: Api["BatchesDrafts"]["Client"]["DraftPayslipsResponse"]["jobId"];
}

const FormMonthSchema = z.strictObject({
  year: z.coerce.number().int(),
  month: z.coerce.number().int().min(1).max(12),
});

const monthDates = ({
  year,
  month,
}: z.infer<typeof FormMonthSchema>): { startOn: Date; endOn: Date } => ({
  startOn: new Date(Date.UTC(year, month - 1, 1)),
  endOn: new Date(Date.UTC(year, month, 0)),
});

export const buildUseGeneratePayslipsAction = ({
  organizationId,
}: {
  organizationId: OrganizationId;
}): UseActionStateFn<GeneratePayslipsResult> => {
  const useGeneratePayslipsAction: UseActionStateFn<GeneratePayslipsResult> = async (
    _prevState,
    formData,
  ) => {
    const month = FormMonthSchema.parse({
      year: formData.get("year"),
      month: formData.get("month"),
    });

    const exchangeRates = parseExchangeRates({ formData });

    const service = BatchesService.create();

    const created = await service.submit({ organizationId, batch: monthDates(month) });

    if (created.status === "error") {
      return { name: "error" as const, err: created.err };
    }

    const {
      result: {
        batch: { id: batchId },
      },
    } = created;

    const drafted = await service.draft({ batchId, exchangeRates });

    if (drafted.status === "error") {
      return { name: "error" as const, err: drafted.err };
    }

    return { name: "ready" as const, result: { batchId, jobId: drafted.result.jobId } };
  };

  return useGeneratePayslipsAction;
};
