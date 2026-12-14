import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { UpdateInsurancesService } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/payroll/insurances/update",
  spec: { tag: "EmploymentContributions" },
  request: {
    body: {
      schema: ApiSchema.InsurancesUpdate.UpdateInsurancesRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.InsurancesUpdate.UpdateInsurancesResponseSchema,
    },
    description: "Insurances updated",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class InsurancesUpdateHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): InsurancesUpdateHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: actionRoute, handler: this.#defineUpdate });
  }

  #defineUpdate = withRest<ActionRoute>(
    withPermission<ActionRoute>(async ({ context, caller }) => {
      const {
        req,
        var: {
          db: { connection },
        },
      } = context;

      const body = req.valid("json");

      const result = await UpdateInsurancesService.create({
        db: connection,
        userId: caller.userId,
      }).update(body);

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to update the insurances",
          }),
        });
      }

      const build = (): Response200<ActionRoute> =>
        encodeWithCodecs({
          schema: ApiSchema.InsurancesUpdate.UpdateInsurancesResponseSchema,
          value: result.result,
        });

      return context.json(build(), 200);
    }),
  );
}
