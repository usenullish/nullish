import { assertNonNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import type { DbStoreInitArgs } from "../../store";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import { getApproval, updateApproval } from "../_helpers/approvals";
import { getMessage } from "../_helpers/messages";

type SelectApprovals = Records["Chat"]["Approvals"]["Select"];
type UpdateApprovals = Records["Chat"]["Approvals"]["Update"];

type SelectMessages = Records["Chat"]["Messages"]["Select"];

type GrantApprovalServiceArgs = DbStoreInitArgs & { approvalId: SelectApprovals["id"] };

interface GrantedApproval {
  message: SelectMessages;
  toolCalls: NonNullable<SelectMessages["toolCalls"]>;
}

class ApprovalConversationMismatchError extends EngineError {}

export class GrantApprovalService extends ServiceContext {
  readonly #approvalId: SelectApprovals["id"];

  private constructor({ approvalId, ...rest }: GrantApprovalServiceArgs) {
    super(rest);

    this.#approvalId = approvalId;
  }

  static create(args: GrantApprovalServiceArgs): GrantApprovalService {
    return new this(args);
  }

  grant({
    conversationId,
    version,
  }: Pick<SelectMessages, "conversationId"> & Pick<UpdateApprovals, "version">): Promise<
    Result<GrantedApproval>
  > {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        const approval = await getApproval({ tx, id: this.#approvalId });
        const message = await getMessage({ tx, id: approval.messageId });

        this.#assertSameConversation({ message, conversationId });

        const { toolCalls } = message;
        assertNonNullish(toolCalls);

        await updateApproval({
          tx,
          id: approval.id,
          values: { status: ApprovalStatus.GRANTED, version },
        });

        return { message, toolCalls };
      });
    });
  }

  #assertSameConversation({
    message,
    conversationId,
  }: { message: SelectMessages } & Pick<SelectMessages, "conversationId">) {
    if (message.conversationId !== conversationId) {
      throw new ApprovalConversationMismatchError(
        `Approval ${this.#approvalId} does not belong to this conversation`,
      );
    }
  }
}
