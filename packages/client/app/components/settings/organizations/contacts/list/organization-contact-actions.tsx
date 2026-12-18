import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteOrganizationContact } from "~/components/settings/organizations/contacts/delete/delete-organization-contact";
import { useOrganization } from "~/context/contexts/organization.context";
import { OrganizationPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const OrganizationContactActions = ({
  contact,
}: {
  contact: Api["OrganizationContacts"]["Client"]["OrganizationContact"];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={contact}
      items={
        <WriteGuard>
          <DropdownMenuItem
            render={
              <Link
                to={OrganizationPath.create({ organizationId: organization.id }).to({
                  path: `/settings/organization/contacts/${contact.id}`,
                })}
              />
            }
          >
            {i18n.core.action.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeleteOrganizationContact contact={contact} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </RecordActions>
  );
};
