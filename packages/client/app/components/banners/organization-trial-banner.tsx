import { useState } from "react";
import { Link } from "react-router";
import { Info } from "lucide-react";
import { type Api, SUBSCRIPTION_PLANS_PATH } from "@usenullish/nullish-schema/server";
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

type PeriodEnd = NonNullable<
  Api["SubscriptionSummaries"]["Client"]["SubscriptionSummary"]["subscription"]["periodEnd"]
>;

export const OrganizationTrialBanner = ({ periodEnd }: { periodEnd: PeriodEnd }) => {
  const { i18n } = useI18n();
  const formatRelativeDays = useFormatRelativeDays();
  const [now] = useState(() => new Date());
  const organization = useOrganization();
  const admin = useIsOrganizationAdmin({ organizationId: organization.id });
  const settings = useOptionalSettings();

  const choosePlan = admin && settings?.payments.enabled === true;

  return (
    <Banner variant="warning">
      <Info />
      <p>
        {replacePlaceholders(i18n.organizations.text.trial, {
          "{when}": formatRelativeDays({ date: periodEnd, now }),
        })}{" "}
        {choosePlan && (
          <Link
            to={OrganizationPath.create({ organizationId: organization.id }).to({
              path: SUBSCRIPTION_PLANS_PATH,
            })}
            className="font-medium underline underline-offset-2"
            {...testId(testIds.subscription.choosePlan)}
          >
            {i18n.organizations.action.choose_plan}
          </Link>
        )}
        {choosePlan && i18n.organizations.text.trial_keep_going}
      </p>
    </Banner>
  );
};
