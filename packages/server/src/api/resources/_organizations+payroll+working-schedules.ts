import {
  DbCollectionWorkingSchedules,
  DbWorkingSchedules,
} from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import { CrudResource } from "./_factories/crud-resource";
import { type ResourceArgs, ResourceProvider } from "./_factories/resource";
import {
  defineDeleteRoute,
  defineGetByIdRoute,
  defineListRoute,
  definePatchRoute,
  definePostRoute,
} from "./_factories/crud-route-config";
import { defineChildListHandler } from "../handlers/child/list";
import { defineGetByIdHandler } from "../handlers/root/get-by-id";
import { defineChildCreateHandler } from "../handlers/child/create";
import { defineUpdateHandler } from "../handlers/root/update";
import { defineDeleteHandler } from "../handlers/root/delete";

type SelectWorkingSchedules = Records["Payroll"]["WorkingSchedules"]["Select"];

const route = {
  spec: { tag: "Payroll" },
} as const;

const childRoute = {
  ...route,
  path: "/organizations/{parentId}/payroll/working-schedules",
} as const;

const rootRoute = {
  ...route,
  path: "/payroll/working-schedules",
} as const;

const listRoute = defineListRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.WorkingSchedules.GetWorkingSchedulesResponseSchema,
    },
    description: "Retrieve the working schedules of the organization",
  },
});

type ListRoute = typeof listRoute;

const getByIdRoute = defineGetByIdRoute({
  ...rootRoute,
  response: {
    body: {
      schema: ApiSchema.WorkingSchedules.GetWorkingScheduleResponseSchema,
    },
    description: "Get a working schedule of the organization",
  },
});

type GetByIdRoute = typeof getByIdRoute;

const createRoute = definePostRoute({
  ...childRoute,
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: {
      schema: ApiSchema.WorkingSchedules.CreateWorkingScheduleRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.WorkingSchedules.CreateWorkingScheduleResponseSchema,
    },
    description: "Create a working schedule of the organization",
  },
});

type CreateRoute = typeof createRoute;

const updateRoute = definePatchRoute({
  ...rootRoute,
  request: {
    body: {
      schema: ApiSchema.WorkingSchedules.UpdateWorkingScheduleRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.WorkingSchedules.UpdateWorkingScheduleResponseSchema,
    },
    description: "Update a working schedule of the organization",
  },
});

type UpdateRoute = typeof updateRoute;

const deleteRoute = defineDeleteRoute({
  ...rootRoute,
  response: {
    description: "Delete a working schedule of the organization",
  },
});

type DeleteRoute = typeof deleteRoute;

@ResourceProvider
export class WorkingSchedulesHandlers extends CrudResource<{
  list: ListRoute;
  getById: GetByIdRoute;
  create: CreateRoute;
  update: UpdateRoute;
  delete: DeleteRoute;
}> {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [rootRoute.path, childRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): WorkingSchedulesHandlers {
    return new this(args);
  }

  protected override readonly defineList = {
    route: listRoute,
    handler: defineChildListHandler<ListRoute, SelectWorkingSchedules>({
      store: (args) => DbCollectionWorkingSchedules.create(args),
      resourceKey: "working+schedules",
      build: ({ result: { data: schedules, pagination } }) => ({
        data: schedules.map(this.#encodeResponse),
        pagination,
      }),
    }),
  };

  protected override readonly defineGetById = {
    route: getByIdRoute,
    handler: defineGetByIdHandler<GetByIdRoute, SelectWorkingSchedules>({
      store: (args) => DbWorkingSchedules.create(args),
      resourceKey: "working+schedule",
      build: ({ result: workingSchedule }) => ({
        workingSchedule: nonNullish(workingSchedule)
          ? this.#encodeResponse(workingSchedule)
          : workingSchedule,
      }),
    }),
  };

  protected override readonly defineCreate = {
    route: createRoute,
    handler: defineChildCreateHandler<CreateRoute, SelectWorkingSchedules>({
      store: (args) => DbCollectionWorkingSchedules.create(args),
      resourceKey: "working+schedule",
      build: ({ result: workingSchedule }) => ({
        workingSchedule: this.#encodeResponse(workingSchedule),
      }),
    }),
  };

  protected override readonly defineUpdate = {
    route: updateRoute,
    handler: defineUpdateHandler<UpdateRoute, SelectWorkingSchedules, SelectWorkingSchedules["id"]>(
      {
        store: (args) => DbWorkingSchedules.create(args),
        resourceKey: "working+schedule",
        build: ({ result: workingSchedule }) => ({
          workingSchedule: this.#encodeResponse(workingSchedule),
        }),
        pKeySchema: ApiSchema.WorkingSchedules.GetWorkingSchedulesRequestSchema.shape.id,
      },
    ),
  };

  protected override readonly defineDelete = {
    route: deleteRoute,
    handler: defineDeleteHandler<DeleteRoute, SelectWorkingSchedules, SelectWorkingSchedules["id"]>(
      {
        store: (args) => DbWorkingSchedules.create(args),
        resourceKey: "working+schedule",
        pKeySchema: ApiSchema.WorkingSchedules.GetWorkingSchedulesRequestSchema.shape.id,
      },
    ),
  };

  #encodeResponse = (workingSchedule: SelectWorkingSchedules) =>
    encodeWithCodecs({
      schema: ApiSchema.WorkingSchedules.WorkingSchedulesResponseSchema,
      value: workingSchedule,
    });
}
