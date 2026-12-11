import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { DbStatutoryAges } from "@usenullish/nullish-engine/payroll";
import type { DbCollectionStore } from "@usenullish/nullish-engine";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { defineListRoute } from "./_factories/crud-route-config";
import * as z from "zod";
import type { Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const listRoute = defineListRoute({
  path: "/payroll/statutory-ages",
  spec: { tag: "StatutoryAges" },
  response: {
    body: { schema: ApiSchema.StatutoryAges.GetStatutoryAgesResponseSchema },
    description: "The ages set by law, e.g. the retirement age",
  },
});

type ListRoute = typeof listRoute;

type SelectStatutoryAges = Records["Payroll"]["StatutoryAges"]["Select"];

@ResourceProvider
export class StatutoryAgesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): StatutoryAgesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#defineList });
  }

  #defineList = withRest<ListRoute>(
    withPermission<ListRoute>(async ({ context, caller }) => {
      const {
        var: {
          db: { connection },
        },
        req,
      } = context;

      const parsedQuery = CommonSchema.Query.ListQuerySchema.safeParse(req.query());

      if (!parsedQuery.success) {
        return errorResponse({
          context,
          error: "Bad Request",
          code: ErrorCode.VALIDATION,
          status: 400,
        });
      }

      const store: Pick<
        DbCollectionStore<SelectStatutoryAges, never, string>,
        "list"
      > = DbStatutoryAges.create({
        db: connection,
        userId: caller.userId,
      });

      const result = await store.list(parsedQuery.data);

      if (result.status === "error") {
        if (result.err instanceof z.ZodError) {
          return errorResponse({
            context,
            error: "Bad Request",
            code: ErrorCode.VALIDATION,
            status: 400,
          });
        }

        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to get the statutory settings",
          }),
        });
      }

      const build = (): Response200<ListRoute> => {
        return encodeWithCodecs({
          schema: ApiSchema.StatutoryAges.GetStatutoryAgesResponseSchema,
          value: result.result,
        });
      };

      return context.json(build(), 200);
    }),
  );
}
