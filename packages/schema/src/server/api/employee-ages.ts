import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { ViewsSchema } from "../../views";

export const EmployeeAgeSchema = ViewsSchema.Payroll.EmployeeAgesView.SelectEmployeeAgesView.extend(
  {
    contributionsStartOn: DateCodec.nullable(),
    retiresOn: DateCodec.nullable(),
  },
);

export const GetEmployeeAgeResponseSchema = z.strictObject({
  employeeAge: EmployeeAgeSchema.nullish(),
});
