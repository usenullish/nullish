import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { VatPeriodStatus } from "@usenullish/nullish-schema/db";
import { Button } from "~/ui/components/button";
import { AccountingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const VatPeriodsToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ListFilters>
        <FilterSelect
          name="status"
          label={i18n.core.label.status}
          options={Object.values(VatPeriodStatus).map((value) => ({
            value,
            label: i18n.core.status[value],
          }))}
        />
      </ListFilters>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={AccountingPath.create({
                organizationId: organization.id,
              }).to({ path: "/vat/periods/new" })}
            />
          }
        >
          <Plus />
          {i18n.vat.action.period_create}
        </Button>
      </WriteGuard>
    </div>
  );
};
