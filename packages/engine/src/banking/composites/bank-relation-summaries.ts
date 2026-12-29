import { DbUserContext } from "@usenullish/nullish-db";
import { isArrayAtLeastOne, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListResult, DbListWithCountArgs } from "../../store";
import { countBankRelations, listBankRelations } from "../../core/_helpers/bank-relations";
import { loadBankRelationSummaries } from "../_helpers/bank-relation-summaries";
import { parseCount, parseQueryArgs } from "../../_query/helpers";

type BankRelationSummary = Composites["BankRelationSummaries"]["Select"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionBankRelationSummaries extends DbUserContext {
  readonly #organizationId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Core.Bank.BankRelationsSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#organizationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionBankRelationSummaries {
    return new this(args);
  }

  list({
    pagination,
    sort,
    count,
  }: DbListWithCountArgs<string>): Promise<Result<DbListResult<BankRelationSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Core.Bank.BankRelationsSchema,
        pKey: DbSchema.Core.Bank.BankRelationsSchema.id,
      });

      const { mode: countMode } = parseCount(count);

      const args = { organizationId: this.#organizationId };

      return await this._withAuth<DbListResult<BankRelationSummary>>(async (tx) => {
        const bankRelations = await listBankRelations({ tx, ...args, ...queryArgs });

        const data = isArrayAtLeastOne(bankRelations)
          ? await loadBankRelationSummaries({ tx, bankRelations })
          : [];

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countBankRelations({ tx, ...args });

        return { data, pagination: { total } };
      });
    });
  }
}
