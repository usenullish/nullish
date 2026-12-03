import { and, asc, eq, inArray, isNotNull, isNull, lt } from "drizzle-orm";
import {
  assertArrayAtMostOne,
  assertNonNullish,
  type Option,
  type Result,
} from "@usenullish/nullish-common";
import {
  DbSchema,
  type PostgresDbInstance,
  SubscriptionProvider,
  SubscriptionStatus,
} from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { updateMany } from "@usenullish/nullish-db";
import { AdminServiceContext, type AdminServiceContextArgs } from "../../_service";

const subscriptions = DbSchema.Subscription.Subscriptions.SubscriptionsSchema;
const plans = DbSchema.Subscription.Plans.PlansSchema;
const organizations = DbSchema.Core.Organizations.OrganizationsSchema;

type Subscription = Records["Subscription"]["Subscriptions"]["Select"];
type Organization = Records["Core"]["Organizations"]["Select"];

export interface SubscriptionTrial {
  subscriptionId: Subscription["id"];
  organizationId: Subscription["organizationId"];
  name: Organization["name"];
  periodEnd: Subscription["periodEnd"];
}

export class SubscriptionTrialsService extends AdminServiceContext {
  private constructor(args: AdminServiceContextArgs) {
    super(args);
  }

  static create(args: { db: PostgresDbInstance }): SubscriptionTrialsService {
    return new this(args);
  }

  list(): Promise<Result<SubscriptionTrial[]>> {
    return this._withDbContext(async (tx) => {
      const rows = await tx
        .select({
          subscriptionId: subscriptions.id,
          organizationId: subscriptions.organizationId,
          name: organizations.name,
          periodEnd: subscriptions.periodEnd,
        })
        .from(subscriptions)
        .innerJoin(plans, eq(plans.id, subscriptions.planId))
        .innerJoin(organizations, eq(organizations.id, subscriptions.organizationId))
        .where(
          and(
            eq(subscriptions.status, SubscriptionStatus.TRIALING),
            eq(plans.provider, SubscriptionProvider.SELF),
            isNotNull(subscriptions.periodEnd),
            isNull(organizations.deletedAt),
          ),
        )
        .orderBy(asc(subscriptions.periodEnd));

      return rows;
    });
  }

  extendTrialEnd({
    subscriptionId,
    periodEnd,
  }: Pick<SubscriptionTrial, "subscriptionId"> & {
    periodEnd: NonNullable<Subscription["periodEnd"]>;
  }): Promise<Result<Option<Subscription>>> {
    return this._withDbContext(async (tx) => {
      const selfPlans = tx
        .select({ id: plans.id })
        .from(plans)
        .where(eq(plans.provider, SubscriptionProvider.SELF));

      const where = and(
        eq(subscriptions.id, subscriptionId),
        eq(subscriptions.status, SubscriptionStatus.TRIALING),
        inArray(subscriptions.planId, selfPlans),
        lt(subscriptions.periodEnd, periodEnd),
      );

      assertNonNullish(where);

      const rows = await updateMany({
        tx,
        table: subscriptions,
        values: { periodEnd },
        returningSchema: RecordsSchema.Subscription.SubscriptionsSchema.SelectSubscriptionsSchema,
        where,
      });

      assertArrayAtMostOne(rows);

      const [row] = rows;
      return row;
    });
  }
}
