import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { FilterDate, FilterSelect, ListFilters } from "~/components/core/list-filters";
import { Button } from "~/ui/components/button";
import { InvoiceStatus } from "@usenullish/nullish-schema/db";
import { BillingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const InvoicesToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ListFilters>
        <FilterSelect
          name="status"
          label={i18n.core.label.status}
          options={Object.values(InvoiceStatus).map((value) => ({
            value,
            label: i18n.invoices.status[value],
          }))}
        />
        <FilterDate name="issueOnFrom" label={i18n.invoices.label.issued_from} />
        <FilterDate name="issueOnTo" label={i18n.invoices.label.issued_to} />
      </ListFilters>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={BillingPath.create({ organizationId: organization.id }).to({
                path: "/invoices/new",
              })}
            />
          }
        >
          <Plus />
          {i18n.invoices.action.create}
        </Button>
      </WriteGuard>
    </div>
  );
};
