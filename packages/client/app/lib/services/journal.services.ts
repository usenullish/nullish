import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiJournal } from "~/lib/api/journal.api";
import type { ApiStreamArgs } from "~/lib/api/_api.browser";
import type { ApiJournalGetByIdArgs } from "~/lib/api/_journal";
import { Service } from "./_services";

export class JournalService extends Service {
  private constructor() {
    super();
  }

  static create(): JournalService {
    return new this();
  }

  submit = async ({
    body,
    organizationId,
    streamId,
  }: {
    body: Api["Journal"]["Client"]["CreateJournalEntryBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  } & ApiStreamArgs): Promise<Result<Api["Journal"]["Client"]["CreateJournalEntryResponse"]>> => {
    try {
      const result = await ApiJournal.create({ streamId }).submit({
        body,
        orgId: organizationId,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  update = async ({
    values: body,
    streamId,
    ...rest
  }: {
    values: Api["Journal"]["Client"]["UpdateJournalEntryBody"];
  } & ApiJournalGetByIdArgs &
    ApiStreamArgs): Promise<Result<Api["Journal"]["Client"]["UpdateJournalEntryResponse"]>> => {
    try {
      const result = await ApiJournal.create({ streamId }).update({
        ...rest,
        body,
      });

      return { status: "success", result };
    } catch (err: unknown) {
      return { status: "error", err };
    }
  };

  delete = async ({
    journalEntryId,
    streamId,
  }: {
    journalEntryId: Api["Journal"]["Client"]["GetJournalEntriesResponse"]["data"][number]["entry"]["id"];
  } & ApiStreamArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiJournal.create({ streamId }).delete({ journalEntryId });
    });
  };
}
