import { FilterSelect, FilterText, ListFilters } from "~/components/core/list-filters";
import { WageTypeKind } from "@usenullish/nullish-schema/db";
import { useI18n } from "~/kit/i18n/i18n.context";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const WageTypesToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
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

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={PayrollPath.create({
                organizationId: organization.id,
              }).to({ path: "/settings/wage-types/new" })}
            />
          }
        >
          <Plus />
          {i18n.wage_types.action.create}
        </Button>
      </WriteGuard>
    </div>
  );
};
