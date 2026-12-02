import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { encodeWithCodecs, isInvalidUuid, type Result } from "@usenullish/nullish-common";
import type { HonoRequest } from "hono";
import type { GuardContext } from "../guards/caller";
import type { ApiCaller } from "../types/api";
import {
  DbCollectionDatasets,
  DbDatasets,
  UploadDatasetsService,
} from "@usenullish/nullish-engine/migration";
import {
  ApiSchema,
  CommonSchema,
  ErrorCode,
  MIGRATION_DATASET_FILE_MAX_SIZE,
} from "@usenullish/nullish-schema/server";
import { bodyLimit } from "hono/body-limit";
import { defineActionWithFormDataRequestBodyRoute } from "./_factories/action-route-config";
import { defineDeleteRoute, defineListRoute } from "./_factories/crud-route-config";
import { defineDeleteHandler } from "../handlers/root/delete";
import { defineChildListHandler } from "../handlers/child/list";
import type { Records } from "@usenullish/nullish-schema/records";
import type { OpenAPIFormDataHandlerContext, Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { RATE_LIMITS, userRateLimitMiddleware } from "../middlewares/rate-limit";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const datasetsRoute = defineActionWithFormDataRequestBodyRoute({
  path: "/migrations/{parentId}/datasets",
  spec: { tag: "Migrations" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.MigrationsDatasets.UploadDatasetRequestSchema },
  },
  response: {
    body: {
      schema: ApiSchema.MigrationsDatasets.UploadDatasetResponseSchema,
    },
    description: "Dataset read from the file and added to the draft migration",
  },
});

type DatasetsRoute = typeof datasetsRoute;

const bundlesRoute = defineActionWithFormDataRequestBodyRoute({
  path: "/migrations/{parentId}/bundles",
  spec: { tag: "Migrations" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.MigrationsDatasets.UploadBundleRequestSchema },
  },
  response: {
    body: {
      schema: ApiSchema.MigrationsDatasets.UploadBundleResponseSchema,
    },
    description: "Datasets read from a single file and added to the draft migration",
  },
});

type BundlesRoute = typeof bundlesRoute;

const replaceDatasetsRoute = defineActionWithFormDataRequestBodyRoute({
  path: "/migrations/{parentId}/datasets/{id}/replace",
  spec: { tag: "Migrations" },
  request: {
    params: {
      schema: CommonSchema.Params.ChildRouteIdParamsSchema,
    },
    body: { schema: ApiSchema.MigrationsDatasets.UploadDatasetRequestSchema },
  },
  response: {
    body: {
      schema: ApiSchema.MigrationsDatasets.UploadDatasetResponseSchema,
    },
    description: "Dataset of the draft migration replaced by the one read from the file",
  },
});

type ReplaceDatasetsRoute = typeof replaceDatasetsRoute;

const replaceBundlesRoute = defineActionWithFormDataRequestBodyRoute({
  path: "/migrations/{parentId}/bundles/replace",
  spec: { tag: "Migrations" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.MigrationsDatasets.ReplaceBundleRequestSchema },
  },
  response: {
    body: {
      schema: ApiSchema.MigrationsDatasets.UploadBundleResponseSchema,
    },
    description: "Datasets of the draft migration replaced by the ones read from a single file",
  },
});

type ReplaceBundlesRoute = typeof replaceBundlesRoute;

const listRoute = defineListRoute({
  path: "/migrations/{parentId}/datasets",
  spec: { tag: "Migrations" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.MigrationsDatasets.GetDatasetsResponseSchema },
    description: "Retrieve the datasets of a migration, without their data",
  },
});

type ListRoute = typeof listRoute;

const deleteRoute = defineDeleteRoute({
  path: "/migrations/datasets",
  spec: { tag: "Migrations" },
  response: {
    description: "Delete a dataset of a migration that has not succeeded",
  },
});

type DeleteRoute = typeof deleteRoute;

type Dataset = Records["Migration"]["Datasets"]["Select"];

@ResourceProvider
export class MigrationsDatasetsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({
      paths: [
        datasetsRoute.path,
        bundlesRoute.path,
        replaceDatasetsRoute.path,
        replaceBundlesRoute.path,
        deleteRoute.path,
      ],
      ...args,
    });
  }

  static create(args: Omit<ResourceArgs, "paths">): MigrationsDatasetsHandlers {
    return new this(args);
  }

  override useCustomMiddleware() {
    [
      datasetsRoute.path,
      bundlesRoute.path,
      replaceDatasetsRoute.path,
      replaceBundlesRoute.path,
    ].forEach((path) => {
      this.app.on(
        "POST",
        this._toHonoPath(path),
        userRateLimitMiddleware({ limit: RATE_LIMITS.datasetsUpload }),
      );

      this.app.on(
        "POST",
        this._toHonoPath(path),
        bodyLimit({
          maxSize: MIGRATION_DATASET_FILE_MAX_SIZE,
          onError: (context) =>
            errorResponse({
              context,
              error: "The file is too large",
              code: ErrorCode.LIMITED,
              status: 413,
            }),
        }),
      );
    });
  }

  override register(): void {
    this.registerFormDataRoute({ route: datasetsRoute, handler: this.#defineUploadDatasets });
    this.registerFormDataRoute({ route: bundlesRoute, handler: this.#defineUploadBundles });
    this.registerFormDataRoute({ route: replaceDatasetsRoute, handler: this.#defineReplace });
    this.registerFormDataRoute({
      route: replaceBundlesRoute,
      handler: this.#defineReplaceBundles,
    });
    this.registerRoute({ route: listRoute, handler: this.#list });
    this.registerRoute({ route: deleteRoute, handler: this.#delete });
  }

  #defineUploadDatasets = withRest<DatasetsRoute, OpenAPIFormDataHandlerContext<DatasetsRoute>>(
    withPermission<DatasetsRoute, OpenAPIFormDataHandlerContext<DatasetsRoute>>(
      async ({ context, caller }) => {
        return await this.#upload({
          context,
          caller,
          upload: async (service) => {
            const { file, ...rest } = context.req.valid("form");

            return await service.upload({
              source: "dataset",
              upload: { ...rest, file: await file.bytes(), name: file.name },
            });
          },
          respond: (dataset) => {
            const build = (): Response200<DatasetsRoute> =>
              encodeWithCodecs({
                schema: ApiSchema.MigrationsDatasets.UploadDatasetResponseSchema,
                value: { dataset },
              });

            return context.json(build(), 200);
          },
        });
      },
    ),
  );

  #defineUploadBundles = withRest<BundlesRoute, OpenAPIFormDataHandlerContext<BundlesRoute>>(
    withPermission<BundlesRoute, OpenAPIFormDataHandlerContext<BundlesRoute>>(
      async ({ context, caller }) => {
        return await this.#upload({
          context,
          caller,
          upload: async (service) => {
            const { file, ...rest } = context.req.valid("form");

            return await service.upload({
              source: "bundle",
              upload: { ...rest, file: await file.bytes(), name: file.name },
            });
          },
          respond: (datasets) => {
            const build = (): Response200<BundlesRoute> =>
              encodeWithCodecs({
                schema: ApiSchema.MigrationsDatasets.UploadBundleResponseSchema,
                value: { datasets },
              });

            return context.json(build(), 200);
          },
        });
      },
    ),
  );

  #defineReplaceBundles = withRest<
    ReplaceBundlesRoute,
    OpenAPIFormDataHandlerContext<ReplaceBundlesRoute>
  >(
    withPermission<ReplaceBundlesRoute, OpenAPIFormDataHandlerContext<ReplaceBundlesRoute>>(
      async ({ context, caller }) => {
        return await this.#upload({
          context,
          caller,
          upload: async (service) => {
            const { file } = context.req.valid("form");

            return await service.replace({
              source: "bundle",
              upload: { file: await file.bytes(), name: file.name },
            });
          },
          respond: (datasets) => {
            const build = (): Response200<ReplaceBundlesRoute> =>
              encodeWithCodecs({
                schema: ApiSchema.MigrationsDatasets.UploadBundleResponseSchema,
                value: { datasets },
              });

            return context.json(build(), 200);
          },
        });
      },
    ),
  );

  async #upload<T>({
    context,
    caller,
    upload,
    respond,
  }: {
    context: GuardContext & { req: Pick<HonoRequest, "param"> };
    caller: ApiCaller;
    upload: (service: UploadDatasetsService) => Promise<Result<T>>;
    respond: (uploaded: T) => Response;
  }): Promise<Response> {
    const parentId = context.req.param("parentId");

    if (isInvalidUuid(parentId)) {
      return errorResponse({
        context,
        error: "Bad Request",
        code: ErrorCode.VALIDATION,
        status: 400,
      });
    }

    const result = await upload(
      UploadDatasetsService.create({
        db: context.var.db.connection,
        userId: caller.userId,
        migrationId: parentId,
      }),
    );

    if (result.status === "error") {
      console.error(result.err);
      return errorResponse({
        context,
        ...toApiError({
          err: result.err,
          fallback: "Failed to upload dataset",
        }),
      });
    }

    return respond(result.result);
  }

  #defineReplace = withRest<
    ReplaceDatasetsRoute,
    OpenAPIFormDataHandlerContext<ReplaceDatasetsRoute>
  >(
    withPermission<ReplaceDatasetsRoute, OpenAPIFormDataHandlerContext<ReplaceDatasetsRoute>>(
      async ({ context, caller }) => {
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

        const id = context.req.param("id");

        if (isInvalidUuid(id)) {
          return errorResponse({
            context,
            error: "Bad Request",
            code: ErrorCode.VALIDATION,
            status: 400,
          });
        }

        const { file, ...rest } = req.valid("form");

        const result = await UploadDatasetsService.create({
          db: connection,
          userId: caller.userId,
          migrationId: parentId,
        }).replace({
          source: "dataset",
          datasetId: id,
          upload: { ...rest, file: await file.bytes(), name: file.name },
        });

        if (result.status === "error") {
          console.error(result.err);
          return errorResponse({
            context,
            ...toApiError({
              err: result.err,
              fallback: "Failed to replace dataset",
            }),
          });
        }

        const build = (): Response200<ReplaceDatasetsRoute> =>
          encodeWithCodecs({
            schema: ApiSchema.MigrationsDatasets.UploadDatasetResponseSchema,
            value: { dataset: result.result },
          });

        return context.json(build(), 200);
      },
    ),
  );

  readonly #list = defineChildListHandler<ListRoute, Dataset>({
    store: (args) => DbCollectionDatasets.create(args),
    resourceKey: "datasets",
    build: ({ result: { data: datasets, pagination } }) =>
      encodeWithCodecs({
        schema: ApiSchema.MigrationsDatasets.GetDatasetsResponseSchema,
        value: { data: datasets, pagination },
      }),
  });

  readonly #delete = defineDeleteHandler<DeleteRoute, Dataset, Dataset["id"]>({
    store: (args) => DbDatasets.create(args),
    resourceKey: "dataset",
    pKeySchema: ApiSchema.MigrationsDatasets.DatasetSchema.shape.id,
  });
}
