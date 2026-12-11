import { DbStatutorySettings } from "@usenullish/nullish-engine/payroll";
import type { DbCollectionStore } from "@usenullish/nullish-engine";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectStatutorySettings = Records["Payroll"]["StatutorySettings"]["Select"];

export class McpToolsStatutorySettings extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsStatutorySettings {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListStatutorySettings();
  }

  override registerWriteTools() {}

  #registerListStatutorySettings() {
    this.registerTool({
      title: "list_statutory_settings",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the payroll values set by law, the same for every organization, each valid from its start date: the retirement age, from which the employees are retirees, and the age from which they owe contributions.",
      inputSchema: z.strictObject({
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.StatutorySettings.GetStatutorySettingsResponseSchema),
      fn: async ({ query }) => {
        const store: Pick<
          DbCollectionStore<SelectStatutorySettings, never, string>,
          "list"
        > = DbStatutorySettings.create(this._args);

        const result = await store.list(query);

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.StatutorySettings.GetStatutorySettingsResponseSchema,
            value,
          }),
        );
      },
    });
  }
}
