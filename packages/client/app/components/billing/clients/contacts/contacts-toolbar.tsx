import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { useClient } from "~/context/contexts/client.context";
import { FilterText, ListFilters } from "~/components/core/list-filters";
import { Button } from "~/ui/components/button";
import { BillingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ContactsToolbar = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const client = useClient();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <ListFilters>
        <FilterText name="search" label={i18n.core.label.search} />
      </ListFilters>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={BillingPath.create({ organizationId: organization.id }).to({
                path: `/clients/${client.id}/contacts/new`,
              })}
            />
          }
          {...testId(testIds.contacts.add)}
        >
          <Plus />
          {i18n.contacts.action.add}
        </Button>
      </WriteGuard>
    </div>
  );
};
