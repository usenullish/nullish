import { encodeWithCodecs, isNullish, type Result } from "@usenullish/nullish-common";
import { getBunServer } from "hono/bun";
import { streamSSE } from "hono/streaming";
import { Chat, type ChatStreamEvent, MAX_CHAT_DURATION_SECONDS } from "@usenullish/nullish-chat";
import { ChatService, MessageService } from "@usenullish/nullish-engine/chat";
import { type Api, ApiSchema, ChatMode, ErrorCode } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { MembershipRole } from "@usenullish/nullish-schema/db";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineStreamRoute } from "./_factories/stream-route-config";
import type { OpenAPIHandlerContext } from "../types/openapi";
import { McpHandler } from "../mcp/mcp";
import { errorResponse, toApiError } from "../_errors";

const organizationIdOf = (domain: Api["Chat"]["Client"]["ChatDomain"]) =>
  domain.type === "organization" ? domain.organizationId : null;

const route = {
  path: "/chat",
  spec: { tag: "Chat" },
} as const;

const postChatRoute = defineStreamRoute({
  ...route,
  request: {
    body: {
      schema: ApiSchema.Chat.ChatRequestSchema,
    },
  },
  response: {
    description: "Streams the events of the chat as server-sent events",
  },
});

type PostChatRoute = typeof postChatRoute;

@ResourceProvider
export class ChatHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [route.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): ChatHandlers {
    return new this(args);
  }

  override register(): void {
    this.app.openapi(postChatRoute, this.#chat);
  }

  #chat = async (context: OpenAPIHandlerContext<PostChatRoute>) => {
    const {
      req,
      var: {
        db: { connection },
        workers: { jobs },
        caller,
        usage,
      },
    } = context;

    if (caller?.type !== "user") {
      return errorResponse({
        context,
        error: "Unauthorized",
        code: ErrorCode.UNAUTHORIZED,
        status: 401,
      });
    }

    if (isNullish(usage) || usage.type !== "llm") {
      console.error("Cannot stream the events: no usage reserved");
      return errorResponse({
        context,
        error: "Internal server error",
        code: ErrorCode.UNEXPECTED,
        status: 500,
      });
    }

    const { meter } = usage;

    const { domain, conversationId, message } = req.valid("json");

    const { userId } = caller;

    const initialized = await ChatService.create({ db: connection, userId }).init({
      organizationId: organizationIdOf(domain),
      conversationId,
      input: { type: "message", message },
    });

    if (initialized.status === "error") {
      console.error(initialized.err);
      return errorResponse({
        context,
        ...toApiError({
          err: initialized.err,
          fallback: "Internal server error",
        }),
      });
    }

    const { conversation, history } = initialized.result;

    // Read only in three cases:
    // - without an organization (why: see packages/chat/AGENTS.md);
    // - in an organization, unless the user asks to write (the domain defaults to read only);
    // - for a reviewer, which the database also enforces through the membership rules.
    const readOnly =
      domain.type === "unscoped" ||
      domain.mode === ChatMode.READ_ONLY ||
      caller.user.roles?.find(({ organizationId }) => organizationId === domain.organizationId)
        ?.role === MembershipRole.REVIEWER;

    const mcp = await McpHandler.create({
      db: connection,
      userId,
      jobs,
      readOnly,
    }).connect();

    if (mcp.status === "error") {
      console.error(mcp.err);
      return errorResponse({
        context,
        ...toApiError({ err: mcp.err, fallback: "Internal server error" }),
      });
    }

    const { result: client } = mcp;

    const messageService = MessageService.create({
      db: connection,
      userId,
      conversationId: conversation.id,
    });

    const recordUsage = async ({
      domain,
      usage: { model, inputTokens, outputTokens },
    }: {
      domain: Api["Chat"]["Client"]["ChatDomain"];
      usage: Extract<Api["Chat"]["Client"]["ChatEvent"], { type: "usage" }>;
    }) => {
      const result = await meter.record({
        usage: {
          organizationId: organizationIdOf(domain),
          conversationId: conversation.id,
          model,
          inputTokens,
          outputTokens,
        },
      });

      // TODO: observability?
      if (result.status === "error") {
        console.error(result.err);
      }
    };

    const recordMessage = async (values: Records["Chat"]["Messages"]["Insert"]) => {
      const result = await messageService.record({ message: values });

      if (result.status === "error") {
        console.error(result.err);
      }
    };

    const recordApproval = async (
      values: Records["Chat"]["Messages"]["Insert"],
    ): Promise<Result<void>> => {
      const result = await messageService.recordWithApproval({ message: values });

      if (result.status === "error") {
        console.error(result.err);
        return result;
      }

      return { status: "success", result: undefined };
    };

    // Bun serve has a default of 10s timeout, that's why we are defining a longer timeout for this request.
    // https://bun.com/guides/http/sse
    // The chat itself gap the number of rounds. We set 5min - and not zero - as worst case scenario.
    const server = getBunServer<Bun.Server<undefined>>(context);
    server?.timeout(req.raw, MAX_CHAT_DURATION_SECONDS);

    return streamSSE(context, async (stream) => {
      const controller = new AbortController();

      // Keep intermediaries (reverse proxies, load balancers) from closing during long pause.
      const heartbeat = setInterval(() => {
        stream.write(": keep-alive\n\n");
      }, 15_000);

      stream.onAbort(() => {
        controller.abort();
      });

      try {
        // Send the conversation ID to the client
        const streamConversationId = async () => {
          await stream.writeSSE({
            event: "conversation",
            data: JSON.stringify(
              encodeWithCodecs({
                schema: ApiSchema.Chat.ChatEventSchema,
                value: {
                  type: "conversation",
                  conversationId: conversation.id,
                },
              }),
            ),
          });
        };

        await streamConversationId();

        // Send the events to the client and records message, approval or usage into the DB
        const streamMessages = async ($event: ChatStreamEvent): Promise<Result<void>> => {
          if ($event.type === "message") {
            await recordMessage($event.message);
            return { status: "success", result: undefined };
          }

          if ($event.type === "approval_request") {
            return await recordApproval($event.message);
          }

          if ($event.type === "usage") {
            await recordUsage({ domain, usage: $event });
          }

          if ($event.type === "done" || $event.type === "error") {
            await meter.close();
          }

          if (controller.signal.aborted) {
            return { status: "success", result: undefined };
          }

          await stream.writeSSE({
            event: $event.type,
            data: JSON.stringify(
              encodeWithCodecs({ schema: ApiSchema.Chat.ChatEventSchema, value: $event }),
            ),
          });

          return { status: "success", result: undefined };
        };

        for await (const $event of Chat.create({ mcp: client }).stream({
          domain:
            domain.type === "organization"
              ? { ...domain, mode: readOnly ? ChatMode.READ_ONLY : domain.mode }
              : domain,
          history,
          input: { type: "message", message },
          signal: controller.signal,
        })) {
          const result = await streamMessages($event);

          if (result.status === "error") {
            await streamMessages({
              type: "error",
              message: "The change could not be submitted for your approval. Please try again.",
            });
            break;
          }
        }
      } finally {
        clearInterval(heartbeat);
        await client.close();
      }
    });
  };
}
