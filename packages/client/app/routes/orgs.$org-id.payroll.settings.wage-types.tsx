import type { Route } from "./+types/orgs.$org-id.payroll.settings.wage-types";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";
import { Pagination } from "~/components/core/pagination";
import { FilterSelect, FilterText, ListFilters } from "~/components/core/list-filters";
import { WageTypeKind } from "@usenullish/nullish-schema/db";
import { WageTypeSummariesTable } from "~/components/settings/payroll/wage-types/list/wage-type-summaries-table";
import { useI18n } from "~/kit/i18n/i18n.context";

export const loader = async (args: Route.LoaderArgs) => {
  return await WageTypeSummariesServer.create().listWageTypeSummaries(args);
};

const PayrollWageTypesPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();

  const summaries = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <ListFilters>
        <FilterText name="search" label={i18n.core.label.search} />
        <FilterSelect
          name="kind"
          label={i18n.wage_types.label.kind}
          options={Object.values(WageTypeKind).map((value) => ({
            value,
            label: i18n.wage_types.kind[value],
          }))}
        />
      </ListFilters>

      <WageTypeSummariesTable summaries={summaries} />

      <Pagination count={summaries.length} />
    </div>
  );
};

export default PayrollWageTypesPage;
