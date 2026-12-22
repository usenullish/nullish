import { TriangleAlert } from "lucide-react";
import type { OrganizationSubscriptionStatus } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useFormatDate } from "~/kit/format/date.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";
import { Banner } from "~/ui/components/banner";

type ExpiresAt = Extract<
  Api["SubscriptionSummaries"]["Client"]["SubscriptionSummary"]["organization"],
  { status: OrganizationSubscriptionStatus.GRACE }
>["expiresAt"];

export const OrganizationGraceBanner = ({ expiresAt }: { expiresAt: ExpiresAt }) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();

  return (
    <Banner variant="warning">
      <TriangleAlert />
      <p {...testId(testIds.organizations.grace)}>
        {replacePlaceholders(i18n.organizations.text.grace, {
          "{date}": formatDate(expiresAt),
        })}
      </p>
    </Banner>
  );
};
