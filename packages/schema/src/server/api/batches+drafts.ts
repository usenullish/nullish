import { JobsSchema } from "../../jobs";
import { ServicesSchema } from "../../services";

export const DraftPayslipsRequestSchema =
  JobsSchema.DraftPayslipsSchema.DraftPayslipsPayloadSchema.pick({
    exchangeRates: true,
  });

export const DraftPayslipsJobStateResponseSchema =
  JobsSchema.DraftPayslipsSchema.DraftPayslipsJobStateSchema;

export const DraftPayslipsResponseSchema = ServicesSchema.PayrollSchema.DraftPayslipsResultSchema;
