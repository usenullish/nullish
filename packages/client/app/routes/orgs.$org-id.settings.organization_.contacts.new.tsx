import { useSearchParams } from "react-router";
import { useOrganization } from "~/context/contexts/organization.context";
import { NewOrganizationContact } from "~/components/settings/organizations/contacts/new/new-organization-contact";
import { CONTACT_TYPE_PARAM } from "~/context/form/new-organization-contact.form";
import type { RouteHandle } from "~/kit/router/route-handle";
import { OrganizationPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      OrganizationPath.create({ organizationId }).to({ path: "/settings/organization/contacts" }),
    label: ({ i18n }) => i18n.contacts.action.create,
  },
};

const NewOrganizationContactPage = () => {
  const { id: organizationId } = useOrganization();
  const [searchParams] = useSearchParams();

  return (
    <NewOrganizationContact
      organizationId={organizationId}
      preselected={searchParams.get(CONTACT_TYPE_PARAM)}
    />
  );
};

// /orgs/:orgId/settings/organization/contacts/new
export default NewOrganizationContactPage;
