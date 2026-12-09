import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiWorkingSchedulesGetByIdArgs {
  id: NonNullable<
    Api["WorkingSchedules"]["Client"]["GetWorkingScheduleResponse"]["workingSchedule"]
  >["id"];
}

export interface ApiWorkingSchedulesWritableArgs {
  workingScheduleId: Api["WorkingSchedules"]["Client"]["WorkingSchedule"]["id"];
}
