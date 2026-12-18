import { CoreSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "./organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { contactFields } from "../_communication";
import { organizationPolicies } from "../_policies";
import { ContactType } from "../../constants/contacts";

export const contactType = CoreSchema.enum("contact_type", ContactType);

export const OrganizationContactsSchema = CoreSchema.table(
  "contacts",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    type: contactType().notNull(),
    lastName: pg.text().notNull(),
    firstName: pg.text(),
    companyName: pg.text(),
    ...contactFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "contacts",
    }),
    pg.check("contacts_last_name_not_blank", sql`btrim(${table.lastName}) <> ''`),
  ],
);
