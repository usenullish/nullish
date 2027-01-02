import * as pg from "drizzle-orm/pg-core";
import { type ColumnType, sql } from "drizzle-orm";
import { ExtraConfigColumn, type PgColumnBaseConfig } from "drizzle-orm/pg-core";
import { vatRateIdReferenceOptional } from "./core/vat";
import { bankRelationIdReferenceOptional } from "./core/bank";
import { CheckConstraint } from "../constants/constraints";

export const billingFields = () => ({
  vatRateId: vatRateIdReferenceOptional(),
  bankRelationId: bankRelationIdReferenceOptional(),
});

export const billingChecks = ({
  constraint,
  column,
}: {
  constraint: CheckConstraint;
  column: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
}) => [pg.check(constraint, sql`${column} >= 0`)];
