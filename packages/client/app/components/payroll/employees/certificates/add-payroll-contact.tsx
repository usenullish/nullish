import { ContactType } from "@usenullish/nullish-schema/db";
import { CONTACT_TYPE_PARAM } from "~/context/form/new-organization-contact.form";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { OrganizationPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const AddPayrollContact = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  return (
    <WriteGuard>
      <Button
        nativeButton={false}
        render={
          <Link
            to={OrganizationPath.create({ organizationId: organization.id }).to({
              path: `/settings/organization/contacts/new?${CONTACT_TYPE_PARAM}=${ContactType.PAYROLL}`,
            })}
          />
        }
      >
        <Plus />
        {i18n.contacts.action.add}
      </Button>
    </WriteGuard>
  );
};
