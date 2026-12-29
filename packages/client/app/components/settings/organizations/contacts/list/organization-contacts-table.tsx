import type { Api } from "@usenullish/nullish-schema/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { SortableHeader } from "~/components/core/sortable-header";
import { OrganizationContactActions } from "~/components/settings/organizations/contacts/list/organization-contact-actions";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useScrollTopOnSearch } from "~/kit/router/scroll-top.hooks";

export const OrganizationContactsTable = ({
  contacts,
}: {
  contacts: Api["OrganizationContacts"]["Client"]["OrganizationContact"][];
}) => {
  const { i18n } = useI18n();

  const containerRef = useScrollTopOnSearch();

  return (
    <Table containerRef={containerRef}>
      <TableHeader>
        <TableRow>
          <SortableHeader field="type" label={i18n.contacts.label.area} />
          <SortableHeader field="firstName" label={i18n.contacts.label.first_name} />
          <SortableHeader field="lastName" label={i18n.contacts.label.last_name} />
          <SortableHeader field="companyName" label={i18n.contacts.label.company_name} />
          <TableHead>{i18n.core.label.email}</TableHead>
          <TableHead>{i18n.core.label.phone}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {contacts.length === 0 ? (
          <TableRow>
            <TableCell colSpan={7} className="text-muted-foreground">
              <ListEmpty label={i18n.contacts.text.empty} />
            </TableCell>
          </TableRow>
        ) : (
          contacts.map((contact) => (
            <TableRow key={contact.id}>
              <TableCell>{i18n.contacts.type[contact.type]}</TableCell>
              <TableCell>{contact.firstName}</TableCell>
              <TableCell>{contact.lastName}</TableCell>
              <TableCell>{contact.companyName}</TableCell>
              <TableCell>{contact.email}</TableCell>
              <TableCell>{contact.phone}</TableCell>
              <TableCell className="w-px">
                <OrganizationContactActions contact={contact} />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
