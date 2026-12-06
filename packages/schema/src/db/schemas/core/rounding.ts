import { CoreSchema } from "./_schema";
import { Rounding } from "../../constants/rounding";

export const rounding = CoreSchema.enum("rounding", Rounding);
