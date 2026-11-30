import { DbCollectionProfiles, DbProfiles } from "@usenullish/nullish-engine/billing";
import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { ApiSchema, CommonSchema, encodeProfileResponse } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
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

type SelectProfiles = Composites["Profiles"]["Select"];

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
      description: "Returns the billing profiles, with their settings and accounts, of a client.",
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
          data: profiles.map(encodeProfileResponse),
          pagination,
        }));
      },
    });
  }

  #registerGetProfile() {
    this.registerTool({
      title: "get_billing_profile",
      annotations: READ_ONLY_TOOL,
      description: "Returns a billing profile, with its settings and accounts, by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.Profiles.GetProfilesRequestSchema.shape.profile.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Profiles.GetProfileResponseSchema),
      fn: async ({ id }) => {
        const result = await DbProfiles.create(this._args).find({ pKey: id });

        return this.mapResult(result, (profile) => ({
          profile: nonNullish(profile) ? encodeProfileResponse(profile) : profile,
        }));
      },
    });
  }

  #registerCreateProfile() {
    this.registerTool({
      title: "create_billing_profile",
      annotations: WRITE_TOOL,
      description:
        "Creates a billing profile for a client, with its settings (null for none) and its accounts (empty for none). The default income account must be an income account without child accounts.",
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
          profile: encodeProfileResponse(profile),
        }));
      },
    });
  }

  #registerUpdateProfile() {
    this.registerTool({
      title: "update_billing_profile",
      annotations: UPDATE_TOOL,
      description:
        "Updates a billing profile with its settings and accounts: the settings or an account with an ID are updated, without one they are added and those left out (null settings) are removed. The current versions of the profile, the updated settings and the updated accounts must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.Profiles.GetProfilesRequestSchema.shape.profile.shape.id,
        values: ApiSchema.Profiles.UpdateProfileRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Profiles.UpdateProfileResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbProfiles.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (profile) => ({
          profile: encodeProfileResponse(profile),
        }));
      },
    });
  }

  #registerDeleteProfile() {
    this.registerTool({
      title: "delete_billing_profile",
      annotations: DELETE_TOOL,
      description: "Deletes a billing profile of a client with its settings and accounts.",
      inputSchema: z.strictObject({
        id: ApiSchema.Profiles.GetProfilesRequestSchema.shape.profile.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Profiles.GetProfileResponseSchema),
      fn: async ({ id }) => {
        const result = await DbProfiles.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (profile) => ({
          profile: nonNullish(profile) ? encodeProfileResponse(profile) : profile,
        }));
      },
    });
  }
}
