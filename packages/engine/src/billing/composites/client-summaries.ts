import { DbUserContext } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListArgs, DbListResult } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import { listClientSummaries } from "../_helpers/client-summaries";

type ClientSummary = Composites["ClientSummaries"]["Select"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionClientSummaries extends DbUserContext {
  readonly #organizationId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Billing.Clients.ClientsSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#organizationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionClientSummaries {
    return new this(args);
  }

  list({ pagination, sort }: DbListArgs<string>): Promise<Result<DbListResult<ClientSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Billing.Clients.ClientsSchema,
        pKey: DbSchema.Billing.Clients.ClientsSchema.id,
      });

      return await this._withAuth<DbListResult<ClientSummary>>(async (tx) => {
        const data = await listClientSummaries({
          tx,
          organizationId: this.#organizationId,
          ...queryArgs,
        });

        return { data };
      });
    });
  }
}
