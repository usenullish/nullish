import { defineListRoute } from "./_factories/crud-route-config";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import type { Response200 } from "../types/openapi";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { SalaryDeclarationReport } from "@usenullish/nullish-engine/payroll";
import * as z from "zod";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const listSalaryDeclarationRoute = defineListRoute({
  path: "/organizations/{parentId}/payroll/reports/salary-declaration",
  spec: { tag: "Reports" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    query: {
      filters: { schema: ApiSchema.SalaryDeclaration.GetSalaryDeclarationQuerySchema },
    },
  },
  response: {
    body: {
      schema: ApiSchema.SalaryDeclaration.GetSalaryDeclarationResponseSchema,
    },
    description:
      "Retrieves the salaries of a year to declare to the AHV, per employment and in total",
  },
});

type Route = typeof listSalaryDeclarationRoute;

@ResourceProvider
export class OrganizationsReportsSalaryDeclaration extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listSalaryDeclarationRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): OrganizationsReportsSalaryDeclaration {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({
      route: listSalaryDeclarationRoute,
      handler: this.#defineSalaryDeclarationList,
    });
  }

  #defineSalaryDeclarationList = withRest<Route>(
    withPermission<Route>(async ({ context, caller }) => {
      const {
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

      const { limit, offset, sort, direction, ...params } = context.req.query();

      const parsedListQuery = CommonSchema.Query.ListQuerySchema.safeParse({
        limit,
        offset,
        sort,
        direction,
      });

      const parsedQuery =
        ApiSchema.SalaryDeclaration.GetSalaryDeclarationQuerySchema.safeParse(params);

      if (!parsedListQuery.success || !parsedQuery.success) {
        return errorResponse({
          context,
          error: "Bad Request",
          code: ErrorCode.VALIDATION,
          status: 400,
        });
      }

      const result = await SalaryDeclarationReport.create({
        db: connection,
        userId: caller.userId,
        organizationId: parentId,
      }).list({ ...parsedQuery.data, ...parsedListQuery.data });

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
            fallback: "Failed to fetch report data",
          }),
        });
      }

      const build = (): Response200<Route> =>
        encodeWithCodecs({
          schema: ApiSchema.SalaryDeclaration.GetSalaryDeclarationResponseSchema,
          value: result.result,
        });

      return context.json(build(), 200);
    }),
  );
}
