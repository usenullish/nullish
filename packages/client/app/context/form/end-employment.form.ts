import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { EmploymentsService } from "~/lib/services/employees+employments.services";
import type { ApiEmploymentsGetByIdArgs } from "~/lib/api/_employees";

const FormEndEmploymentSchema = ApiSchema.Employments.UpdateEmploymentRequestSchema.extend({
  endOn: z.coerce.date(),
  version: z.coerce.number(),
});

export const buildUseEndEmploymentAction = ({
  id,
}: ApiEmploymentsGetByIdArgs): UseActionStateFn => {
  const useEndEmploymentAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormEndEmploymentSchema.parse({
      endOn: formData.get("endOn"),
      version: formData.get("version"),
    });

    const result = await EmploymentsService.create().update({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useEndEmploymentAction;
};
