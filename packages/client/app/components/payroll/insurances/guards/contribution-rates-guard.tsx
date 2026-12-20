import type { ReactNode } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { Link } from "react-router";
import { Settings } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ContributionRatesGuard = ({
  rates,
  children,
}: {
  rates: Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"][];
  children: ReactNode;
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  if (rates.some(({ type }) => type === ContributionRateType.ORGANIZATION)) {
    return children;
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-xs text-muted-foreground">{i18n.insurances.text.no_contribution_rate}</p>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={PayrollPath.create({ organizationId: organization.id }).to({
                path: "/settings/contributions",
              })}
            />
          }
          {...testId(testIds.contributionRates.setUp)}
        >
          <Settings />
          {i18n.insurances.action.set_up_contributions}
        </Button>
      </WriteGuard>
    </div>
  );
};
