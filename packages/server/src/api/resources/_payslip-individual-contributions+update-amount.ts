import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { isInvalidUuid, encodeWithCodecs } from "@usenullish/nullish-common";
import { UpdatePayslipIndividualContributionService } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/payroll/payslip-individual-contributions/{parentId}/update-amount",
  spec: { tag: "Payroll" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: {
      schema:
        ApiSchema.PayslipIndividualContributions.UpdatePayslipIndividualContributionRequestSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.PayslipIndividualContributions.UpdatePayslipIndividualContributionResponseSchema,
    },
    description: "Amount of an individual contribution of a draft payslip updated",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class PayslipIndividualContributionsUpdateAmountHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(
    args: Omit<ResourceArgs, "paths">,
  ): PayslipIndividualContributionsUpdateAmountHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: actionRoute, handler: this.#defineUpdateAmount });
  }

  #defineUpdateAmount = withRest<ActionRoute>(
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

      const result = await UpdatePayslipIndividualContributionService.create({
        db: connection,
        userId: caller.userId,
        payslipIndividualContributionId: parentId,
      }).updateAmount({ values });

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to update the amount of the individual contribution",
          }),
        });
      }

      const { result: contribution } = result;

      const build = (): Response200<ActionRoute> => ({
        contribution: encodeWithCodecs({
          schema:
            ApiSchema.PayslipIndividualContributions.PayslipIndividualContributionResponseSchema,
          value: contribution,
        }),
      });

      return context.json(build(), 200);
    }),
  );
}
