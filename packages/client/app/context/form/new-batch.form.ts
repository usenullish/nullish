import type { UseActionStateFn } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchesService } from "~/lib/services/batches.services";
import * as z from "zod";

type OrganizationId = Api["Organizations"]["Client"]["Organization"]["id"];

type CreateBatchResponse = Api["Batches"]["Client"]["CreateBatchResponse"];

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

export const buildUseNewBatchAction = ({
  organizationId,
}: {
  organizationId: OrganizationId;
}): UseActionStateFn<CreateBatchResponse> => {
  const useNewBatchAction: UseActionStateFn<CreateBatchResponse> = async (_prevState, formData) => {
    const month = FormMonthSchema.parse({
      year: formData.get("year"),
      month: formData.get("month"),
    });

    const result = await BatchesService.create().submit({
      organizationId,
      batch: monthDates(month),
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useNewBatchAction;
};
