import type { Nullable } from "@usenullish/nullish-common";
import { type SQL, sql, type SQLWrapper } from "drizzle-orm";
import { CURRENCY_VALUE_PRECISION } from "../constants/currencies";

export const castCurrencyValue = (value: SQLWrapper): SQL<bigint> =>
  sql<bigint>`(${value})::numeric(${sql.raw(`${CURRENCY_VALUE_PRECISION}`)}, 0)`.mapWith(BigInt);

export const castText = <T extends Nullable<string> = string>(
  value: NonNullable<T> | SQLWrapper,
): SQL<T> => sql<T>`(${value})::text`;
