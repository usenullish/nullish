import { isNullish, nonNullish } from "@usenullish/nullish-common";
import { OrganizationSubscriptionStatus, SubscriptionStatus } from "@usenullish/nullish-schema/db";
import { useOrganization } from "~/context/contexts/organization.context";
import { useOptionalSubscription } from "~/context/contexts/subscription.context";
import { OrganizationDeletedBanner } from "~/components/banners/organization-deleted-banner";
import { OrganizationGraceBanner } from "~/components/banners/organization-grace-banner";
import { OrganizationTrialBanner } from "~/components/banners/organization-trial-banner";
import { SubscriptionEndingBanner } from "~/components/banners/subscription-ending-banner";

export const OrganizationBanner = () => {
  const { deletedAt } = useOrganization();
  const summary = useOptionalSubscription();

  if (nonNullish(deletedAt)) {
    return <OrganizationDeletedBanner />;
  }

  if (isNullish(summary)) {
    return null;
  }

  const {
    subscription: { status, periodEnd, cancelAt },
    organization,
  } = summary;

  switch (status) {
    case SubscriptionStatus.TRIALING:
      return nonNullish(periodEnd) ? <OrganizationTrialBanner periodEnd={periodEnd} /> : null;
    case SubscriptionStatus.PAST_DUE:
      return organization.status === OrganizationSubscriptionStatus.GRACE ? (
        <OrganizationGraceBanner expiresAt={organization.expiresAt} />
      ) : null;
    case SubscriptionStatus.ACTIVE:
      return nonNullish(cancelAt) ? (
        <SubscriptionEndingBanner key={cancelAt.getTime()} cancelAt={cancelAt} />
      ) : null;
    case SubscriptionStatus.INACTIVE:
      return null;
  }
};
