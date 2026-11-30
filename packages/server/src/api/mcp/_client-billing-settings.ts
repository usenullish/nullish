import {
  DbClientBillingSettings,
  DbCollectionClientBillingSettings,
} from "@usenullish/nullish-engine/billing";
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

type SelectClientBillingSettings = Records["Billing"]["ClientBillingSettings"]["Select"];

export class McpToolsClientBillingSettings extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsClientBillingSettings {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListClientBillingSettings();
    this.#registerGetClientBillingSetting();
  }

  override registerWriteTools() {
    this.#registerCreateClientBillingSetting();
    this.#registerUpdateClientBillingSetting();
    this.#registerDeleteClientBillingSetting();
  }

  #registerListClientBillingSettings() {
    this.registerTool({
      title: "list_client_billing_settings",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the billing settings of a client, at most one. They take precedence over the billing settings and the default income system account of the organization, which apply to the null values.",
      inputSchema: z.strictObject({
        clientId: ApiSchema.Clients.GetClientsRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.ClientBillingSettings.GetClientBillingSettingsResponseSchema,
      ),
      fn: async ({ clientId, query }) => {
        const store: DbCollectionStore<SelectClientBillingSettings, unknown, string> =
          DbCollectionClientBillingSettings.create({
            ...this._args,
            foreignKeyId: clientId,
          });

        const result = await store.list(query);

        return this.mapResult(result, ({ data: settings, pagination }) => ({
          data: settings.map(this.#encodeResponse),
          pagination,
        }));
      },
    });
  }

  #registerGetClientBillingSetting() {
    this.registerTool({
      title: "get_client_billing_setting",
      annotations: READ_ONLY_TOOL,
      description: "Returns a client billing setting by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.ClientBillingSettings.GetClientBillingSettingsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.ClientBillingSettings.GetClientBillingSettingResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbClientBillingSettings.create(this._args).find({ pKey: id });

        return this.mapResult(result, (setting) => ({
          setting: nonNullish(setting) ? this.#encodeResponse(setting) : setting,
        }));
      },
    });
  }

  #registerCreateClientBillingSetting() {
    this.registerTool({
      title: "create_client_billing_setting",
      annotations: WRITE_TOOL,
      description:
        "Creates the billing settings of a client, which can only have one. They take precedence over the billing settings and the default income system account of the organization, which apply to the null values. The income account must be an income account without child accounts.",
      inputSchema: z.strictObject({
        clientId: ApiSchema.Clients.GetClientsRequestSchema.shape.id,
        values: ApiSchema.ClientBillingSettings.CreateClientBillingSettingRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.ClientBillingSettings.CreateClientBillingSettingResponseSchema,
      ),
      fn: async ({ clientId, values }) => {
        const result = await DbCollectionClientBillingSettings.create({
          ...this._args,
          foreignKeyId: clientId,
        }).insert({ values });

        return this.mapResult(result, (setting) => ({
          setting: this.#encodeResponse(setting),
        }));
      },
    });
  }

  #registerUpdateClientBillingSetting() {
    this.registerTool({
      title: "update_client_billing_setting",
      annotations: UPDATE_TOOL,
      description:
        "Updates a client billing setting. Setting a value to null applies the one of the organization again. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.ClientBillingSettings.GetClientBillingSettingsRequestSchema.shape.id,
        values: ApiSchema.ClientBillingSettings.UpdateClientBillingSettingRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.ClientBillingSettings.UpdateClientBillingSettingResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbClientBillingSettings.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (setting) => ({
          setting: this.#encodeResponse(setting),
        }));
      },
    });
  }

  #registerDeleteClientBillingSetting() {
    this.registerTool({
      title: "delete_client_billing_setting",
      annotations: DELETE_TOOL,
      description: "Deletes the billing settings of a client.",
      inputSchema: z.strictObject({
        id: ApiSchema.ClientBillingSettings.GetClientBillingSettingsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.ClientBillingSettings.GetClientBillingSettingResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbClientBillingSettings.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (setting) => ({
          setting: nonNullish(setting) ? this.#encodeResponse(setting) : setting,
        }));
      },
    });
  }

  #encodeResponse = (setting: SelectClientBillingSettings) => encodeAuditFieldsResponse(setting);
}
