import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { EmployeeBankRelationsService } from "~/lib/services/employees+bank-relations.services";
import { readEmployeeBankRelationFormFields } from "~/context/form/_employee-bank-relation.form";
import type { ApiEmployeeBankRelationsGetByIdArgs } from "~/lib/api/_employees";

const FormEmployeeBankRelationEditSchema =
  ApiSchema.EmployeeBankRelations.UpdateEmployeeBankRelationRequestSchema.extend({
    version: z.coerce.number(),
  });

const update = async ({
  id,
  values,
}: ApiEmployeeBankRelationsGetByIdArgs & {
  values: Api["EmployeeBankRelations"]["Client"]["UpdateEmployeeBankRelationBody"];
}): ReturnType<UseActionStateFn> => {
  const result = await EmployeeBankRelationsService.create().update({ id, values });

  if (result.status === "error") {
    return { name: "error" as const, err: result.err };
  }

  return { name: "ready" as const, result: undefined };
};

export const buildUseEmployeeBankRelationEditAction = ({
  id,
}: ApiEmployeeBankRelationsGetByIdArgs): UseActionStateFn => {
  const useEmployeeBankRelationEditAction: UseActionStateFn = async (_prevState, formData) =>
    await update({
      id,
      values: FormEmployeeBankRelationEditSchema.parse({
        ...readEmployeeBankRelationFormFields({ formData }),
        version: formData.get("version"),
      }),
    });

  return useEmployeeBankRelationEditAction;
};

export const buildUseDisableEmployeeBankRelationAction = ({
  id,
  version,
}: ApiEmployeeBankRelationsGetByIdArgs &
  Pick<
    Api["EmployeeBankRelations"]["Client"]["EmployeeBankRelation"],
    "version"
  >): UseActionStateFn => {
  const useDisableEmployeeBankRelationAction: UseActionStateFn = async () =>
    await update({ id, values: { version, disabledAt: new Date() } });

  return useDisableEmployeeBankRelationAction;
};
