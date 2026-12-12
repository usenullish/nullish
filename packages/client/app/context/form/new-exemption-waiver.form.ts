import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { ExemptionWaiversService } from "~/lib/services/employments+exemption-waivers.services";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import {
  FormExemptionWaiverYearsSchema,
  readExemptionWaiverYearsFormFields,
} from "~/context/form/_exemption-waiver.form";

const FormCreateExemptionWaiverSchema =
  ApiSchema.ExemptionWaivers.CreateExemptionWaiverRequestSchema.extend(
    FormExemptionWaiverYearsSchema.shape,
  );

export const buildUseNewExemptionWaiverAction = ({
  employmentId,
}: ApiWithEmploymentIdArgs): UseActionStateFn => {
  const useNewExemptionWaiverAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormCreateExemptionWaiverSchema.parse({
      type: formData.get("type"),
      ...readExemptionWaiverYearsFormFields({ formData }),
    });

    const result = await ExemptionWaiversService.create().create({ employmentId, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewExemptionWaiverAction;
};
