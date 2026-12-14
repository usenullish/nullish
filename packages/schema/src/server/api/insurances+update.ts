import * as z from "zod";
import { ServicesSchema } from "../../services";
import { EmploymentContributionResponseSchema } from "./employments+contributions";

export const UpdateInsurancesRequestSchema =
  ServicesSchema.PayrollSchema.UpdateInsurancesArgsSchema;

export const UpdateInsurancesResponseSchema = z.strictObject({
  insured: z.array(EmploymentContributionResponseSchema),
  removed: z.array(EmploymentContributionResponseSchema),
});
