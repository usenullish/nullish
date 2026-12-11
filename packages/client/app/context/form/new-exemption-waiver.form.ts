import * as z from "zod";
import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { ExemptionWaiversService } from "~/lib/services/employments+exemption-waivers.services";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

const FormCreateExemptionWaiverSchema =
  ApiSchema.ExemptionWaivers.CreateExemptionWaiverRequestSchema.extend({
    year: z.coerce.number().int(),
  });

export const buildUseNewExemptionWaiverAction = ({
  employmentId,
}: ApiWithEmploymentIdArgs): UseActionStateFn => {
  const useNewExemptionWaiverAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormCreateExemptionWaiverSchema.parse({
      year: formData.get("year"),
    });

    const result = await ExemptionWaiversService.create().create({ employmentId, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewExemptionWaiverAction;
};
