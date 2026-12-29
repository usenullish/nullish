import * as z from "zod";

export const PasswordRequestSchema = z.object({
  password: z.string().min(1),
});
