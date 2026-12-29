import { DbUserContext } from "@usenullish/nullish-db";
import { isArrayAtLeastOne, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListResult, DbListWithCountArgs } from "../../store";
import { countBankRelations, listBankRelations } from "../../core/_helpers/bank-relations";
import { countUnreconciledMovements } from "../_helpers/movements";
import { listLatestClosingBalances } from "../_helpers/statements";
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

      return await this._withAuth<DbListResult<BankRelationSummary>>(async (tx) => {
        const bankRelations = await listBankRelations({
          tx,
          organizationId: this.#organizationId,
          ...queryArgs,
        });

        const pagination =
          countMode === "exact"
            ? { total: await countBankRelations({ tx, organizationId: this.#organizationId }) }
            : undefined;

        const bankRelationIds = bankRelations.map(({ id }) => id);

        if (!isArrayAtLeastOne(bankRelationIds)) {
          return { data: [], pagination };
        }

        const unreconciled = await countUnreconciledMovements({ tx, bankRelationIds });
        const balances = await listLatestClosingBalances({ tx, bankRelationIds });

        const data = bankRelations.map((bankRelation) =>
          CompositesSchema.BankRelationSummariesSchema.SelectBankRelationSummariesSchema.parse({
            bankRelation,
            movements: { unreconciled: unreconciled.get(bankRelation.id) ?? 0 },
            balance: balances.get(bankRelation.id) ?? null,
          }),
        );

        return { data, pagination };
      });
    });
  }
}
