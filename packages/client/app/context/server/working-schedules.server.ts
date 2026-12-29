import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { WorkingSchedulesService } from "~/lib/services/working-schedules.services";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class WorkingSchedulesServer extends ServerLoader {
  #service = WorkingSchedulesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): WorkingSchedulesServer {
    return new WorkingSchedulesServer({ context: "working-schedules" });
  }

  async listWorkingSchedules(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["WorkingSchedules"]["Client"]["GetWorkingSchedulesResponse"]>> {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the working schedules",
      defaultSort: { field: "weeklyHours", direction: "asc" },
      loaderWithOrgIdFn: ({ query, ...rest }) =>
        this.#service.list({ ...rest, query: { ...query, count: { mode: "exact" } } }),
    });
  }

  async listAll(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["WorkingSchedules"]["Client"]["GetWorkingSchedulesResponse"]>> {
    return await this._loadNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the working schedules",
      loaderWithOrgIdFn: this.#service.listAll,
    });
  }

  async getWorkingSchedule(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["WorkingSchedules"]["Client"]["GetWorkingScheduleResponse"]>> {
    return await this._loadNestedWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the working schedule",
        missingId: "Missing working schedule ID",
      },
      loaderWithIdsFn: this.#service.getById,
    });
  }
}
