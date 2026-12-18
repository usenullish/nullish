import { ServicesSchema } from "../../services";
import { UpdateBatchResponseSchema } from "./batches";

export const CarryOverPayslipsRequestSchema =
  ServicesSchema.PayrollSchema.CarryOverPayslipsArgsSchema;

export const CarryOverPayslipsResponseSchema = UpdateBatchResponseSchema;
