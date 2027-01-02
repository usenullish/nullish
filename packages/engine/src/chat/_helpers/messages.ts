import type { SelectManyFilterArgs, Tx } from "@usenullish/nullish-db";
import { selectMany } from "@usenullish/nullish-db";
import { DbSchema, MessageRole } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, isNotNull, lt, ne, sql, type SQL } from "drizzle-orm";
import {
  assertArrayExactlyOne,
  assertNonNullish,
  isNullish,
  nonNullish,
  type Option,
} from "@usenullish/nullish-common";

type Conversation = Records["Chat"]["Conversations"]["Select"];
type Message = Records["Chat"]["Messages"]["Select"];
type InsertMessages = Records["Chat"]["Messages"]["Insert"];
type FilterMessages = Records["Chat"]["Messages"]["Filter"];

export const buildMessagesWhere = ({ positionBefore, textOnly }: FilterMessages): Option<SQL> => {
  const messages = DbSchema.Chat.Messages.MessagesSchema;

  return and(
    nonNullish(positionBefore) ? lt(messages.position, positionBefore) : undefined,
    textOnly === true
      ? and(ne(messages.role, MessageRole.TOOL), isNotNull(messages.content))
      : undefined,
  );
};

export const listMessages = async ({
  tx,
  conversationId,
  filters,
  ...queryArgs
}: {
  tx: Tx;
  conversationId: Conversation["id"];
  filters: Option<FilterMessages>;
} & Required<SelectManyFilterArgs>): Promise<Message[]> =>
  await selectMany({
    tx,
    table: DbSchema.Chat.Messages.MessagesSchema,
    schema: RecordsSchema.Chat.MessagesSchema.SelectMessagesSchema,
    where: and(
      eq(DbSchema.Chat.Messages.MessagesSchema.conversationId, conversationId),
      isNullish(filters) ? undefined : buildMessagesWhere(filters),
    ),
    ...queryArgs,
  });

export const getMessage = async ({
  tx,
  id,
}: { tx: Tx } & Pick<Message, "id">): Promise<Message> => {
  const messages = await selectMany({
    tx,
    table: DbSchema.Chat.Messages.MessagesSchema,
    schema: RecordsSchema.Chat.MessagesSchema.SelectMessagesSchema,
    where: eq(DbSchema.Chat.Messages.MessagesSchema.id, id),
  });

  assertArrayExactlyOne(messages);

  const [message] = messages;
  return message;
};

export const insertMessage = async ({
  tx,
  conversationId,
  values,
}: {
  tx: Tx;
  conversationId: Conversation["id"];
  values: InsertMessages;
}): Promise<Message> => {
  const table = DbSchema.Chat.Messages.MessagesSchema;

  const [row] = await tx
    .insert(table)
    .values({
      ...values,
      conversationId,
      position: sql`(SELECT COALESCE(MAX(${table.position}), -1) + 1 FROM ${table} WHERE ${table.conversationId} = ${conversationId})`,
    })
    .returning();

  assertNonNullish(row);

  return RecordsSchema.Chat.MessagesSchema.SelectMessagesSchema.parse(row);
};
