import { FilterDate, FilterSelect, ListFilters } from "~/components/core/list-filters";
import { OrganizationContribution, StatutoryContribution } from "@usenullish/nullish-schema/db";
import { AddRateMenu } from "~/components/settings/payroll/contributions/list/add-rate-menu";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { ENDS_FROM_KEY } from "~/context/constants/contributions.constants";

export const ContributionRatesToolbar = ({ endsFrom }: { endsFrom: string }) => {
  const { i18n } = useI18n();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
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
        <FilterDate
          name={ENDS_FROM_KEY}
          label={i18n.contributions.label.applies_from}
          defaultValue={endsFrom}
        />
      </ListFilters>

      <WriteGuard>
        <AddRateMenu />
      </WriteGuard>
    </div>
  );
};
