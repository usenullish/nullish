import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { EmploymentPositionsService } from "~/lib/services/employment-positions.services";
import {
  FormDatesFieldsSchema,
  FormPositionFieldsSchema,
  readDatesFormFields,
  readPositionFormFields,
} from "~/context/form/_employment.form";
import type { ApiWithEmployeeIdArgs } from "~/lib/api/_employees";

const { CreateEmploymentPositionRequestSchema } = ApiSchema.EmploymentPosition;

const FormCreateEmploymentPositionSchema = z.strictObject({
  employment: CreateEmploymentPositionRequestSchema.shape.employment.extend(
    FormDatesFieldsSchema.shape,
  ),
  position: CreateEmploymentPositionRequestSchema.shape.position.extend(
    FormPositionFieldsSchema.shape,
  ),
});

export const buildUseNewEmploymentAction = ({
  employeeId,
  organizationId,
}: ApiWithEmployeeIdArgs & {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}): UseActionStateFn => {
  const useNewEmploymentAction: UseActionStateFn = async (_prevState, formData) => {
    const employmentPosition = FormCreateEmploymentPositionSchema.parse({
      employment: {
        ...readDatesFormFields({ formData }),
        employeeId,
        statutoryContributionsExempt: formData.get("statutoryContributionsExempt") === "true",
      },
      position: readPositionFormFields({ formData }),
    });

    const result = await EmploymentPositionsService.create().submit({
      organizationId,
      employmentPosition,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewEmploymentAction;
};
