import * as z from "zod";
import { NotEmptyStringSchema } from "./string";

export const BigIntSchema = z.strictObject({
  __bigint__: NotEmptyStringSchema.regex(/^-?\d+$/, {
    message:
      "Must be a whole number, in the smallest unit for an amount (e.g. 14202 for CHF 142.02)",
  }),
});

export const BigIntCodec = z.codec(BigIntSchema, z.bigint(), {
  decode: ({ __bigint__ }) => BigInt(__bigint__),
  encode: (value) => ({ __bigint__: value.toString() }),
});
