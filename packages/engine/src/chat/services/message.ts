import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Records } from "@usenullish/nullish-schema/records";
import type { DbStoreInitArgs } from "../../store";
import { ServiceContext } from "../../_service/service";
import { insertApproval } from "../_helpers/approvals";
import { insertMessage } from "../_helpers/messages";

type ConversationId = Records["Chat"]["Conversations"]["Select"]["id"];

type SelectMessages = Records["Chat"]["Messages"]["Select"];
type InsertMessages = Records["Chat"]["Messages"]["Insert"];
type SelectApprovals = Records["Chat"]["Approvals"]["Select"];

type MessageServiceArgs = DbStoreInitArgs & { conversationId: ConversationId };

export class MessageService extends ServiceContext {
  readonly #conversationId: ConversationId;

  private constructor({ conversationId, ...rest }: MessageServiceArgs) {
    super(rest);

    this.#conversationId = conversationId;
  }

  static create(args: MessageServiceArgs): MessageService {
    return new this(args);
  }

  record({ message: values }: { message: InsertMessages }): Promise<Result<SelectMessages>> {
    return tryCatch(async () => {
      return await this._withAuth(
        async (tx) => await insertMessage({ tx, conversationId: this.#conversationId, values }),
      );
    });
  }

  recordWithApproval({
    message: values,
  }: {
    message: InsertMessages;
  }): Promise<Result<{ message: SelectMessages; approval: SelectApprovals }>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        const message = await insertMessage({ tx, conversationId: this.#conversationId, values });
        const approval = await insertApproval({ tx, messageId: message.id });

        return { message, approval };
      });
    });
  }
}
