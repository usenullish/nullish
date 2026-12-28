import type { FormAction } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { EmployeeBankRelationsService } from "~/lib/services/employees+bank-relations.services";
import { readEmployeeBankRelationFormFields } from "~/context/form/_employee-bank-relation.form";
import type { ApiWithEmployeeIdArgs } from "~/lib/api/_employees";

export const buildUseNewEmployeeBankRelationAction = ({
  employeeId,
}: ApiWithEmployeeIdArgs): FormAction => {
  const useNewEmployeeBankRelationAction: FormAction = async ({ formData }) => {
    const bankRelation =
      ApiSchema.EmployeeBankRelations.CreateEmployeeBankRelationRequestSchema.parse(
        readEmployeeBankRelationFormFields({ formData }),
      );

    const result = await EmployeeBankRelationsService.create().submit({
      employeeId,
      bankRelation,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewEmployeeBankRelationAction;
};
