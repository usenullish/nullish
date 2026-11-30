import { DbCollectionProfiles, DbProfiles } from "@usenullish/nullish-engine/billing";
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

type SelectProfiles = Records["Billing"]["Profiles"]["Select"];

export class McpToolsProfiles extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsProfiles {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListProfiles();
    this.#registerGetProfile();
  }

  override registerWriteTools() {
    this.#registerCreateProfile();
    this.#registerUpdateProfile();
    this.#registerDeleteProfile();
  }

  #registerListProfiles() {
    this.registerTool({
      title: "list_billing_profiles",
      annotations: READ_ONLY_TOOL,
      description: "Returns the billing profiles of a client.",
      inputSchema: z.strictObject({
        clientId: ApiSchema.Clients.GetClientsRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Profiles.GetProfilesResponseSchema),
      fn: async ({ clientId, query }) => {
        const store: DbCollectionStore<SelectProfiles, unknown, string> =
          DbCollectionProfiles.create({
            ...this._args,
            foreignKeyId: clientId,
          });

        const result = await store.list(query);

        return this.mapResult(result, ({ data: profiles, pagination }) => ({
          data: profiles.map(this.#encodeResponse),
          pagination,
        }));
      },
    });
  }

  #registerGetProfile() {
    this.registerTool({
      title: "get_billing_profile",
      annotations: READ_ONLY_TOOL,
      description: "Returns a billing profile by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.Profiles.GetProfilesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Profiles.GetProfileResponseSchema),
      fn: async ({ id }) => {
        const result = await DbProfiles.create(this._args).find({ pKey: id });

        return this.mapResult(result, (profile) => ({
          profile: nonNullish(profile) ? this.#encodeResponse(profile) : profile,
        }));
      },
    });
  }

  #registerCreateProfile() {
    this.registerTool({
      title: "create_billing_profile",
      annotations: WRITE_TOOL,
      description:
        "Creates a billing profile for a client. The account must be an income account without child accounts.",
      inputSchema: z.strictObject({
        clientId: ApiSchema.Clients.GetClientsRequestSchema.shape.id,
        values: ApiSchema.Profiles.CreateProfileRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Profiles.CreateProfileResponseSchema),
      fn: async ({ clientId, values }) => {
        const result = await DbCollectionProfiles.create({
          ...this._args,
          foreignKeyId: clientId,
        }).insert({ values });

        return this.mapResult(result, (profile) => ({
          profile: this.#encodeResponse(profile),
        }));
      },
    });
  }

  #registerUpdateProfile() {
    this.registerTool({
      title: "update_billing_profile",
      annotations: UPDATE_TOOL,
      description:
        "Updates a billing profile. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.Profiles.GetProfilesRequestSchema.shape.id,
        values: ApiSchema.Profiles.UpdateProfileRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Profiles.UpdateProfileResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbProfiles.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (profile) => ({
          profile: this.#encodeResponse(profile),
        }));
      },
    });
  }

  #registerDeleteProfile() {
    this.registerTool({
      title: "delete_billing_profile",
      annotations: DELETE_TOOL,
      description: "Deletes a billing profile of a client.",
      inputSchema: z.strictObject({
        id: ApiSchema.Profiles.GetProfilesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Profiles.GetProfileResponseSchema),
      fn: async ({ id }) => {
        const result = await DbProfiles.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (profile) => ({
          profile: nonNullish(profile) ? this.#encodeResponse(profile) : profile,
        }));
      },
    });
  }

  #encodeResponse = (profile: SelectProfiles) => encodeAuditFieldsResponse(profile);
}
