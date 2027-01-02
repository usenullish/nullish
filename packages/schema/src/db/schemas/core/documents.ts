import { CoreSchema } from "./_schema";
import { DocumentType } from "../../constants/documents";
import { primaryKey } from "../_common";
import { organizationIdReference } from "./organizations";
import * as pg from "drizzle-orm/pg-core";
import { auditFields } from "../_audit";
import { sql } from "drizzle-orm";
import { organizationPolicies } from "../_policies";
import { languageCode } from "../_language";
import { CheckConstraint, UniqueConstraint } from "../../constants/constraints";

export const documentType = CoreSchema.enum("document_type_v2", DocumentType);

export const DocumentTemplatesSchema = CoreSchema.table(
  "document_templates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    type: documentType().notNull(),
    name: pg.text().notNull(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "document_templates",
    }),
    pg
      .uniqueIndex(UniqueConstraint.DOCUMENT_TEMPLATES_ORG_TYPE_NAME_UQ)
      .on(table.organizationId, table.type, table.name),
  ],
);

const documentTemplateIdCascadeReference = () =>
  pg
    .uuid()
    .references(() => DocumentTemplatesSchema.id, { onDelete: "cascade" })
    .notNull();

export const TemplateContentsSchema = CoreSchema.table(
  "template_contents",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    templateId: documentTemplateIdCascadeReference(),
    language: languageCode().notNull(),
    html: pg.text().notNull(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "template_contents",
    }),
    pg
      .uniqueIndex(UniqueConstraint.TEMPLATE_CONTENTS_TEMPLATE_LANGUAGE_UQ)
      .on(table.templateId, table.language),
    // Enforces max 256 KB (256 * 1024 = 262,144 characters in UTF-8)
    pg.check(
      CheckConstraint.TEMPLATE_CONTENTS_HTML_MAX_LENGTH,
      sql`char_length(${table.html}) <= 262144`,
    ),
  ],
);
