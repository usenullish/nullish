import { useClient } from "~/context/contexts/client.context";
import { ContactActions } from "~/components/billing/clients/contacts/contact-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";
import type { Api } from "@usenullish/nullish-schema/server";

export const ContactsTable = ({
  contacts,
}: {
  contacts: Api["Contacts"]["Client"]["GetContactsResponse"]["data"];
}) => {
  const { i18n } = useI18n();
  const client = useClient();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{i18n.contacts.label.first_name}</TableHead>
          <TableHead>{i18n.contacts.label.last_name}</TableHead>
          <TableHead>{i18n.core.label.email}</TableHead>
          <TableHead>{i18n.core.label.phone}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {contacts.length === 0 ? (
          <TableRow>
            <TableCell colSpan={5} className="text-muted-foreground">
              <ListEmpty label={i18n.contacts.text.empty} />
            </TableCell>
          </TableRow>
        ) : (
          contacts.map((contact) => (
            <TableRow key={contact.id} {...testId(testIds.contacts.contact)}>
              <TableCell>{contact.firstName}</TableCell>
              <TableCell>{contact.lastName}</TableCell>
              <TableCell>{contact.email}</TableCell>
              <TableCell>{contact.phone}</TableCell>
              <TableCell className="w-px">
                <ContactActions contact={contact} clientId={client.id} />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
