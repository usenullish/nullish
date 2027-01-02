import { DbUserContext } from "@usenullish/nullish-db";
import { isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListArgs, DbListResult } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import { listMessageSummaries } from "../_helpers/message-summaries";

type MessageSummary = Composites["MessageSummaries"]["Select"];
type FilterMessageSummaries = Composites["MessageSummaries"]["Filter"];

type SelectConversations = Records["Chat"]["Conversations"]["Select"];

export class DbCollectionMessageSummaries extends DbUserContext {
  readonly #conversationId: SelectConversations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Chat.Messages.MessagesSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectConversations["id"]>) {
    super(args);

    this.#conversationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectConversations["id"]>,
  ): DbCollectionMessageSummaries {
    return new this(args);
  }

  list({
    filters,
    pagination,
    sort,
  }: DbListArgs<string, FilterMessageSummaries>): Promise<Result<DbListResult<MessageSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Chat.Messages.MessagesSchema,
        pKey: DbSchema.Chat.Messages.MessagesSchema.id,
      });

      const parsedFilters = isNullish(filters)
        ? undefined
        : CompositesSchema.MessageSummariesSchema.FilterMessageSummariesSchema.parse(filters);

      return await this._withAuth<DbListResult<MessageSummary>>(async (tx) => {
        const data = await listMessageSummaries({
          tx,
          conversationId: this.#conversationId,
          filters: parsedFilters,
          ...queryArgs,
        });

        return { data };
      });
    });
  }
}
