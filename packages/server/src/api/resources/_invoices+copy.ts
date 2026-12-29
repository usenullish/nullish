import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { isInvalidUuid } from "@usenullish/nullish-common";
import { CopyInvoiceService } from "@usenullish/nullish-engine/billing";
import {
  ApiSchema,
  CommonSchema,
  ErrorCode,
  encodeInvoiceResponse,
} from "@usenullish/nullish-schema/server";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/billing/invoices/{parentId}/copy",
  spec: { tag: "Invoices" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: {
      schema: ApiSchema.InvoicesCopy.CopyInvoiceRequestSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.InvoicesCopy.CopyInvoiceResponseSchema },
    description: "Draft invoice created with the lines of the invoice",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class InvoicesCopyHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): InvoicesCopyHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: actionRoute, handler: this.#defineCopy });
  }

  #defineCopy = withRest<ActionRoute>(
    withPermission<ActionRoute>(async ({ context, caller }) => {
      const {
        req,
        var: {
          db: { connection },
        },
      } = context;

      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return errorResponse({
          context,
          error: "Bad Request",
          code: ErrorCode.VALIDATION,
          status: 400,
        });
      }

      const values = req.valid("json");

      const result = await CopyInvoiceService.create({
        db: connection,
        userId: caller.userId,
        streamId: caller.streamId,
        invoiceId: parentId,
      }).copy(values);

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to copy invoice",
          }),
        });
      }

      const build = (): Response200<ActionRoute> => {
        return { invoice: encodeInvoiceResponse(result.result) };
      };

      return context.json(build(), 200);
    }),
  );
}
