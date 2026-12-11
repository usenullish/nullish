import { DbStatutoryAges } from "@usenullish/nullish-engine/payroll";
import type { DbCollectionStore } from "@usenullish/nullish-engine";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectStatutoryAges = Records["Payroll"]["StatutoryAges"]["Select"];

export class McpToolsStatutoryAges extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsStatutoryAges {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListStatutoryAges();
  }

  override registerWriteTools() {}

  #registerListStatutoryAges() {
    this.registerTool({
      title: "list_statutory_ages",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the ages set by law, the same for every organization, per legal sex and valid between their dates: the age from which the employees owe contributions and the age from which they are retirees, both in months. A row applies to the people who reach its age in whole years during its dates; when two apply, the earlier age reached counts.",
      inputSchema: z.strictObject({
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.StatutoryAges.GetStatutoryAgesResponseSchema),
      fn: async ({ query }) => {
        const store: Pick<
          DbCollectionStore<SelectStatutoryAges, never, string>,
          "list"
        > = DbStatutoryAges.create(this._args);

        const result = await store.list(query);

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.StatutoryAges.GetStatutoryAgesResponseSchema,
            value,
          }),
        );
      },
    });
  }
}
