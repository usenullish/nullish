import { sql } from "drizzle-orm";
import * as pg from "drizzle-orm/pg-core";

export const ibanFormatCheck = (column: pg.AnyPgColumn) =>
  sql`${column} ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'`;
