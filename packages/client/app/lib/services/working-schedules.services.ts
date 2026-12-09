import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import { ApiWorkingSchedulesSsr } from "~/lib/api/working-schedules.ssr.api";
import { ApiWorkingSchedules } from "~/lib/api/working-schedules.api";
import type {
  ApiWorkingSchedulesGetByIdArgs,
  ApiWorkingSchedulesWritableArgs,
} from "~/lib/api/_working-schedules";
import { Service } from "./_services";

export class WorkingSchedulesService extends Service {
  private constructor() {
    super();
  }

  static create(): WorkingSchedulesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs &
    ApiListArgs): Promise<
    Result<Api["WorkingSchedules"]["Client"]["GetWorkingSchedulesResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiWorkingSchedulesSsr.create({ cookie }).list(rest);
    });
  };

  listAll = async ({
    cookie,
    orgId,
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs): Promise<
    Result<Api["WorkingSchedules"]["Client"]["GetWorkingSchedulesResponse"]>
  > => {
    return await tryCatch(async () => {
      const api = ApiWorkingSchedulesSsr.create({ cookie });

      const workingSchedules = await this._listAll({
        listFn: async (query) => {
          const { data: workingSchedules } = await api.list({ orgId, query });
          return workingSchedules;
        },
      });

      return { data: workingSchedules };
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiWorkingSchedulesGetByIdArgs): Promise<
    Result<Api["WorkingSchedules"]["Client"]["GetWorkingScheduleResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiWorkingSchedulesSsr.create({ cookie }).getById({ id });
    });
  };

  submit = async ({
    workingSchedule,
    organizationId,
  }: {
    workingSchedule: Api["WorkingSchedules"]["Client"]["CreateWorkingScheduleBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  }): Promise<Result<Api["WorkingSchedules"]["Client"]["CreateWorkingScheduleResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiWorkingSchedules.create().submit({
        body: workingSchedule,
        orgId: organizationId,
      });
    });
  };

  update = async ({
    values: body,
    workingScheduleId,
  }: {
    values: Api["WorkingSchedules"]["Client"]["UpdateWorkingScheduleBody"];
  } & ApiWorkingSchedulesWritableArgs): Promise<
    Result<Api["WorkingSchedules"]["Client"]["UpdateWorkingScheduleResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiWorkingSchedules.create().update({ workingScheduleId, body });
    });
  };

  delete = async ({
    workingScheduleId,
  }: ApiWorkingSchedulesWritableArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiWorkingSchedules.create().delete({ workingScheduleId });
    });
  };
}
