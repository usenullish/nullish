import { createSelectSchema } from "drizzle-orm/zod";
import { SalaryCertificateBoxesView } from "../../../db/views/payroll/salary-certificate-boxes";
import { refineCurrencyValue } from "../../../db/_refine";
import { SelectSalaryCertificatesSchema } from "../../../records/schemas/payroll/salary-certificates";
import { SelectWageTypesSchema } from "../../../records/schemas/payroll/wage-types";

export const SelectSalaryCertificateBoxesView = createSelectSchema(
  SalaryCertificateBoxesView,
).extend({
  salaryCertificateId: SelectSalaryCertificatesSchema.shape.id,
  box: SelectWageTypesSchema.shape.salaryCertificateBox.unwrap(),
  amount: refineCurrencyValue,
  wageTypes: SelectWageTypesSchema.pick({ code: true, name: true }).array(),
});
