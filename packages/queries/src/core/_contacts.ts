import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq } from "drizzle-orm";

type Contact = Records["Core"]["OrganizationContacts"]["Select"];

const contactsTable = DbSchema.Core.Contacts.OrganizationContactsSchema;

export const getContact = async ({
  tx,
  organizationId,
  contactId,
}: {
  tx: Tx;
  organizationId: Contact["organizationId"];
  contactId: Contact["id"];
}): Promise<Contact> => {
  const contacts = await selectMany({
    tx,
    table: contactsTable,
    schema: RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema,
    where: and(eq(contactsTable.organizationId, organizationId), eq(contactsTable.id, contactId)),
  });

  assertArrayExactlyOne(contacts);

  const [contact] = contacts;
  return contact;
};
