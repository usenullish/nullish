import * as pg from "drizzle-orm/pg-core";
import { type ColumnType, sql } from "drizzle-orm";
import { ExtraConfigColumn, type PgColumnBaseConfig } from "drizzle-orm/pg-core";
import { vatRateIdReferenceOptional } from "./core/vat";
import { bankRelationIdReferenceOptional } from "./core/bank";

export const billingFields = () => ({
  vatRateId: vatRateIdReferenceOptional(),
  bankRelationId: bankRelationIdReferenceOptional(),
});

export const billingChecks = ({
  tableName,
  column,
}: {
  tableName: string;
  column: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
}) => [pg.check(`${tableName}_payment_term_days_non_negative`, sql`${column} >= 0`)];
