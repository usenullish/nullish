import * as z from "zod";
import { OrganizationSubscriptionStatus } from "../../db/constants/subscriptions";
import { RecordsSchema } from "../../records";

export const SubscriptionOrganizationSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal(OrganizationSubscriptionStatus.OPEN),
    expiresAt: z.date().nullable(),
  }),
  z.strictObject({
    status: z.literal(OrganizationSubscriptionStatus.GRACE),
    expiresAt: z.date(),
  }),
  z.strictObject({
    status: z.literal(OrganizationSubscriptionStatus.LOCKED),
  }),
]);

export const SubscriptionRulesSchema = z.strictObject({
  members: z.strictObject({
    max: RecordsSchema.Subscription.PlanRulesSchema.SelectPlanRulesSchema.shape.maxMembers,
    remaining: z.int().nonnegative(),
  }),
  employees: z
    .strictObject({
      max: RecordsSchema.Subscription.PlanRulesSchema.SelectPlanRulesSchema.shape.maxEmployees.unwrap(),
      remaining: z.int().nonnegative(),
    })
    .nullable(),
});

export const SubscriptionPlanSchema = RecordsSchema.Subscription.PlansSchema.SelectPlansSchema.pick(
  { provider: true },
).extend({ rules: SubscriptionRulesSchema.nullable() });

export const SubscriptionProductSchema =
  RecordsSchema.Subscription.ExternalProductsSchema.SelectExternalProductsSchema.pick({
    name: true,
  });

export const SelectSubscriptionSummariesSchema = z.strictObject({
  subscription: RecordsSchema.Subscription.SubscriptionsSchema.SelectSubscriptionsSchema,
  plan: SubscriptionPlanSchema,
  product: SubscriptionProductSchema.nullable(),
  organization: SubscriptionOrganizationSchema,
});
