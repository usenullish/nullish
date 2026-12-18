import {
  DbCollectionOrganizationContacts,
  DbOrganizationContacts,
} from "@usenullish/nullish-engine/core";
import type { DbCollectionStore } from "@usenullish/nullish-engine";
import {
  ApiSchema,
  CommonSchema,
  encodeAuditFieldsResponse,
} from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import {
  DELETE_TOOL,
  WRITE_TOOL,
  READ_ONLY_TOOL,
  McpTools,
  type McpToolsInitArgs,
  UPDATE_TOOL,
} from "./_tools";

type SelectOrganizationContacts = Records["Core"]["OrganizationContacts"]["Select"];
type FilterOrganizationContacts = Records["Core"]["OrganizationContacts"]["Filter"];

export class McpToolsOrganizationContacts extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsOrganizationContacts {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListOrganizationContacts();
    this.#registerGetOrganizationContact();
  }

  override registerWriteTools() {
    this.#registerCreateOrganizationContact();
    this.#registerUpdateOrganizationContact();
    this.#registerDeleteOrganizationContact();
  }

  #registerListOrganizationContacts() {
    this.registerTool({
      title: "list_organization_contacts",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the contacts of an organization, the people to reach for a given type, e.g. payroll for the person named on the salary certificates. The contacts of the clients are returned by list_contacts.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.OrganizationContacts.GetOrganizationContactsFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContacts.GetOrganizationContactsResponseSchema,
      ),
      fn: async ({ organizationId, query, filters }) => {
        const store: DbCollectionStore<
          SelectOrganizationContacts,
          unknown,
          string,
          FilterOrganizationContacts
        > = DbCollectionOrganizationContacts.create({
          ...this._args,
          foreignKeyId: organizationId,
        });

        const result = await store.list({ ...query, filters });

        return this.mapResult(result, ({ data: contacts, pagination }) => ({
          data: contacts.map(this.#encodeResponse),
          pagination,
        }));
      },
    });
  }

  #registerGetOrganizationContact() {
    this.registerTool({
      title: "get_organization_contact",
      annotations: READ_ONLY_TOOL,
      description: "Returns a contact of an organization by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.OrganizationContacts.GetOrganizationContactsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContacts.GetOrganizationContactResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbOrganizationContacts.create(this._args).find({ pKey: id });

        return this.mapResult(result, (contact) => ({
          contact: nonNullish(contact) ? this.#encodeResponse(contact) : contact,
        }));
      },
    });
  }

  #registerCreateOrganizationContact() {
    this.registerTool({
      title: "create_organization_contact",
      annotations: WRITE_TOOL,
      description: "Creates a contact for an organization.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.OrganizationContacts.CreateOrganizationContactRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContacts.CreateOrganizationContactResponseSchema,
      ),
      fn: async ({ organizationId, values }) => {
        const result = await DbCollectionOrganizationContacts.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).insert({ values });

        return this.mapResult(result, (contact) => ({
          contact: this.#encodeResponse(contact),
        }));
      },
    });
  }

  #registerUpdateOrganizationContact() {
    this.registerTool({
      title: "update_organization_contact",
      annotations: UPDATE_TOOL,
      description:
        "Updates a contact of an organization. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.OrganizationContacts.GetOrganizationContactsRequestSchema.shape.id,
        values: ApiSchema.OrganizationContacts.UpdateOrganizationContactRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContacts.UpdateOrganizationContactResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbOrganizationContacts.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (contact) => ({
          contact: this.#encodeResponse(contact),
        }));
      },
    });
  }

  #registerDeleteOrganizationContact() {
    this.registerTool({
      title: "delete_organization_contact",
      annotations: DELETE_TOOL,
      description: "Deletes a contact of an organization.",
      inputSchema: z.strictObject({
        id: ApiSchema.OrganizationContacts.GetOrganizationContactsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContacts.GetOrganizationContactResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbOrganizationContacts.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (contact) => ({
          contact: nonNullish(contact) ? this.#encodeResponse(contact) : contact,
        }));
      },
    });
  }

  #encodeResponse = (contact: SelectOrganizationContacts) => encodeAuditFieldsResponse(contact);
}
