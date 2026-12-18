import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { FilterDate, FilterSelect, ListFilters } from "~/components/core/list-filters";
import { VatType } from "@usenullish/nullish-schema/db";
import { Button } from "~/ui/components/button";
import { AccountingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const VatRatesToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ListFilters>
        <FilterSelect
          name="type"
          label={i18n.core.label.type}
          options={Object.values(VatType).map((value) => ({
            value,
            label: i18n.vat.type[value],
          }))}
        />
        <FilterDate name="validOn" label={i18n.core.label.valid_on} />
      </ListFilters>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={AccountingPath.create({
                organizationId: organization.id,
              }).to({ path: "/vat/rates/new" })}
            />
          }
        >
          <Plus />
          {i18n.vat.action.rate_create}
        </Button>
      </WriteGuard>
    </div>
  );
};
