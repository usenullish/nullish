import * as z from "zod";
import { emptyStringToNull, type Result, withoutSpaces } from "@usenullish/nullish-common";
import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { EmployeesService } from "~/lib/services/employees.services";
import {
  readAddressFormFields,
  readCommunicationFormFields,
  readTextFormField,
} from "~/context/form/_contact-details.form";

interface SubmitEmployeeArgs {
  formData: FormData;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}

type CreatedEmployee = Api["Employees"]["Client"]["CreateEmployeeResponse"];

export const buildUseNewEmployeeAction = ({
  organizationId,
}: Pick<SubmitEmployeeArgs, "organizationId">): UseActionStateFn<CreatedEmployee> => {
  const useNewEmployeeAction: UseActionStateFn<CreatedEmployee> = async (_prevState, formData) => {
    const result = await submitEmployee({ formData, organizationId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useNewEmployeeAction;
};

const { shape } = ApiSchema.Employees.CreateEmployeeRequestSchema;

const FormCreateEmployeeSchema = ApiSchema.Employees.CreateEmployeeRequestSchema.extend({
  bornOn: z.coerce.date(),
  civilStatusOn: emptyStringToNull(z.coerce.date().nullable()),
  phone: withoutSpaces(shape.phone),
});

export const readEmployeeFormFields = ({ formData }: { formData: FormData }) => {
  const { website: _website, ...communication } = readCommunicationFormFields({ formData });

  return {
    lastName: formData.get("lastName"),
    firstName: formData.get("firstName"),
    legalSex: formData.get("legalSex"),
    bornOn: formData.get("bornOn"),
    nationality: readTextFormField({ formData, key: "nationality" })?.toUpperCase() ?? null,
    residenceCategory: readTextFormField({ formData, key: "residenceCategory" }),
    civilStatus: formData.get("civilStatus"),
    civilStatusOn: readTextFormField({ formData, key: "civilStatusOn" }),
    socialInsuranceNumber: readTextFormField({ formData, key: "socialInsuranceNumber" }),
    withholdingTaxCode:
      readTextFormField({ formData, key: "withholdingTaxCode" })?.toUpperCase() ?? null,
    ...readAddressFormFields({ formData }),
    ...communication,
  };
};

const submitEmployee = async ({
  formData,
  organizationId,
}: SubmitEmployeeArgs): Promise<Result<CreatedEmployee>> => {
  const employee = FormCreateEmployeeSchema.parse(readEmployeeFormFields({ formData }));

  return await EmployeesService.create().submit({ organizationId, employee });
};
