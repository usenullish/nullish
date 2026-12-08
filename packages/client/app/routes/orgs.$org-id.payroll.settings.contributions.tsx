import type { Route } from "./+types/orgs.$org-id.payroll.settings.contributions";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { Pagination } from "~/components/core/pagination";
import { FilterDate, FilterSelect, ListFilters } from "~/components/core/list-filters";
import { OrganizationContribution, StatutoryContribution } from "@usenullish/nullish-schema/db";
import { ContributionRateSummariesTable } from "~/components/settings/payroll/contributions/contribution-rate-summaries-table";
import { useI18n } from "~/kit/i18n/i18n.context";

export const loader = async (args: Route.LoaderArgs) => {
  return await ContributionRateSummariesServer.create().listContributionRateSummaries(args);
};

const PayrollContributionsPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();

  const summaries = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <ListFilters>
        <FilterSelect
          name="contribution"
          label={i18n.contributions.label.contribution}
          options={[
            ...Object.values(StatutoryContribution).map((value) => ({
              value,
              label: i18n.contributions.statutory_contribution[value],
            })),
            ...Object.values(OrganizationContribution).map((value) => ({
              value,
              label: i18n.contributions.organization_contribution[value],
            })),
          ]}
        />
        <FilterDate name="validFrom" label={i18n.core.label.valid_from} />
      </ListFilters>

      <ContributionRateSummariesTable summaries={summaries} />

      <Pagination count={summaries.length} />
    </div>
  );
};

export default PayrollContributionsPage;
