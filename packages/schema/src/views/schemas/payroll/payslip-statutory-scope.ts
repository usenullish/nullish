import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { PayslipStatutoryScopeView } from "../../../db/views/payroll/payslip-statutory-scope";
import { SelectPayslipsSchema } from "../../../records/schemas/payroll/payslips";

export const SelectPayslipStatutoryScopeView = createSelectSchema(PayslipStatutoryScopeView).extend(
  {
    payslipId: SelectPayslipsSchema.shape.id,
    paysSocialSecurity: z.boolean(),
    paysUnemploymentInsurance: z.boolean(),
    hasRetireeExemption: z.boolean(),
    hasSmallSalaryExemption: z.boolean(),
  },
);
