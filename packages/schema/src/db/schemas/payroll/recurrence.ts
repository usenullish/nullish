import { PayrollSchema } from "./_schema";
import { WageRecurrence } from "../../constants/wages";

export const wageRecurrence = PayrollSchema.enum("wage_recurrence_v2", WageRecurrence);
