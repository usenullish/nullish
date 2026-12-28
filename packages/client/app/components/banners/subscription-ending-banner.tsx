import { useState } from "react";
import { Link } from "react-router";
import { Info } from "lucide-react";
import { type Api, SUBSCRIPTION_DETAILS_PATH } from "@usenullish/nullish-schema/server";
import { ENDING_BANNER_MS } from "~/context/constants/subscriptions.constants";
import { useOrganization } from "~/context/contexts/organization.context";
import { useIsOrganizationAdmin } from "~/context/hooks/memberships.hooks";
import { useOptionalSettings } from "~/context/contexts/settings.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatRelativeDays } from "~/kit/format/date.hooks";
import { OrganizationPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";
import { Banner } from "~/ui/components/banner";

type CancelAt = NonNullable<
  Api["SubscriptionSummaries"]["Client"]["SubscriptionSummary"]["subscription"]["cancelAt"]
>;

export const SubscriptionEndingBanner = ({ cancelAt }: { cancelAt: CancelAt }) => {
  const { i18n } = useI18n();
  const formatRelativeDays = useFormatRelativeDays();
  const [now] = useState(() => new Date());
  const organization = useOrganization();
  const admin = useIsOrganizationAdmin({ organizationId: organization.id });
  const settings = useOptionalSettings();

  const renew = admin && settings?.payments.enabled === true;

  if (cancelAt.getTime() - now.getTime() > ENDING_BANNER_MS) {
    return null;
  }

  return (
    <Banner variant="warning">
      <Info />
      <p>
        {replacePlaceholders(i18n.organizations.text.ending, {
          "{when}": formatRelativeDays({ date: cancelAt, now }),
        })}{" "}
        {renew && (
          <Link
            to={OrganizationPath.create({ organizationId: organization.id }).to({
              path: SUBSCRIPTION_DETAILS_PATH,
            })}
            className="font-medium underline underline-offset-2"
            {...testId(testIds.subscription.renew)}
          >
            {i18n.organizations.action.renew}
          </Link>
        )}
        {renew && i18n.organizations.text.ending_keep_going}
      </p>
    </Banner>
  );
};
