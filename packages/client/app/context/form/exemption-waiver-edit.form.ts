import * as z from "zod";
import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { ExemptionWaiversService } from "~/lib/services/employments+exemption-waivers.services";
import type { ApiExemptionWaiversGetByIdArgs } from "~/lib/api/_employees";
import {
  FormExemptionWaiverYearsSchema,
  readExemptionWaiverYearsFormFields,
} from "~/context/form/_exemption-waiver.form";

const FormExemptionWaiverEditSchema =
  ApiSchema.ExemptionWaivers.UpdateExemptionWaiverRequestSchema.extend({
    ...FormExemptionWaiverYearsSchema.shape,
    version: z.coerce.number(),
  });

export const buildUseExemptionWaiverEditAction = ({
  id,
}: ApiExemptionWaiversGetByIdArgs): UseActionStateFn => {
  const useExemptionWaiverEditAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormExemptionWaiverEditSchema.parse({
      ...readExemptionWaiverYearsFormFields({ formData }),
      version: formData.get("version"),
    });

    const result = await ExemptionWaiversService.create().update({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useExemptionWaiverEditAction;
};
