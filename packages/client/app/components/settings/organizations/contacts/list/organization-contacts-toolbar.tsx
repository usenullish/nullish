import { Link } from "react-router";
import { Plus } from "lucide-react";
import { ContactType } from "@usenullish/nullish-schema/db";
import { FilterSelect, FilterText, ListFilters } from "~/components/core/list-filters";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { useOrganization } from "~/context/contexts/organization.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { OrganizationPath } from "~/navigation";
import { Button } from "~/ui/components/button";

export const OrganizationContactsToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ListFilters>
        <FilterSelect
          name="type"
          label={i18n.contacts.label.area}
          options={Object.values(ContactType).map((value) => ({
            value,
            label: i18n.contacts.type[value],
          }))}
        />
        <FilterText name="search" label={i18n.core.label.search} />
      </ListFilters>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={OrganizationPath.create({
                organizationId: organization.id,
              }).to({ path: "/settings/organization/contacts/new" })}
            />
          }
        >
          <Plus />
          {i18n.contacts.action.add}
        </Button>
      </WriteGuard>
    </div>
  );
};
