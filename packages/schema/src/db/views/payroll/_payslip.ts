import type { Nullable } from "@usenullish/nullish-common";
import { and, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { ContributionAmountMethod } from "../../constants/contributions";
import {
  PayslipStatutoryContributionsSchema,
  StatutoryContributionRatesSchema,
} from "../../schemas";
import { orgSubscriptionIsValid, userBelongsToOrg } from "../../schemas/_policies";
import { castText } from "../../_sql";

export const amountMethod = (column: AnyPgColumn) =>
  castText<Nullable<ContributionAmountMethod>>(column).as("amount_method");
export const noAmountMethod = () =>
  castText<Nullable<ContributionAmountMethod>>(sql`NULL`).as("amount_method");

type Rate = (typeof StatutoryContributionRatesSchema.$inferSelect)["rate"];
type Base = (typeof PayslipStatutoryContributionsSchema.$inferSelect)["base"];

export const rate = (column: AnyPgColumn) =>
  sql<Nullable<Rate>>`${column}`.mapWith(StatutoryContributionRatesSchema.rate).as("rate");
export const noRate = () =>
  sql<Nullable<Rate>>`NULL::numeric`.mapWith(StatutoryContributionRatesSchema.rate).as("rate");

export const base = (column: AnyPgColumn) =>
  sql<Nullable<Base>>`${column}`.mapWith(PayslipStatutoryContributionsSchema.base).as("base");
export const noBase = () =>
  sql<Nullable<Base>>`NULL::numeric`.mapWith(PayslipStatutoryContributionsSchema.base).as("base");

export const userBelongsToValidOrg = (organizationId: AnyPgColumn) =>
  and(userBelongsToOrg({ organizationId }), orgSubscriptionIsValid({ organizationId }));
