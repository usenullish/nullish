import * as pg from "drizzle-orm/pg-core";
import { type ColumnType, sql } from "drizzle-orm";
import { ExtraConfigColumn, type PgColumnBaseConfig } from "drizzle-orm/pg-core";
import { vatRateIdReference } from "./core/vat";
import { bankRelationIdReference } from "./core/bank";

export const billingFields = () => ({
  vatRateId: vatRateIdReference(),
  bankRelationId: bankRelationIdReference(),
});

export const billingChecks = ({
  tableName,
  column,
}: {
  tableName: string;
  column: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
}) => [pg.check(`${tableName}_payment_term_days_non_negative`, sql`${column} >= 0`)];
