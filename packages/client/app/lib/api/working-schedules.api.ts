import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";
import type { ApiWorkingSchedulesWritableArgs } from "~/lib/api/_working-schedules";

export class ApiWorkingSchedules extends AppApi {
  static create(): ApiWorkingSchedules {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    orgId,
  }: {
    body: Api["WorkingSchedules"]["Client"]["CreateWorkingScheduleBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["WorkingSchedules"]["Client"]["CreateWorkingScheduleResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/working-schedules`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema: ApiSchema.WorkingSchedules.CreateWorkingScheduleRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/payroll/working-schedules`,
      });
    }

    const result = await response.json();

    return ApiSchema.WorkingSchedules.CreateWorkingScheduleResponseSchema.parse(result);
  };

  update = async ({
    workingScheduleId,
    body,
  }: {
    body: Api["WorkingSchedules"]["Client"]["UpdateWorkingScheduleBody"];
  } & ApiWorkingSchedulesWritableArgs): Promise<
    Api["WorkingSchedules"]["Client"]["UpdateWorkingScheduleResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/working-schedules/${workingScheduleId}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.WorkingSchedules.UpdateWorkingScheduleRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/working-schedules/${workingScheduleId}`,
      });
    }

    const result = await response.json();

    return ApiSchema.WorkingSchedules.UpdateWorkingScheduleResponseSchema.parse(result);
  };

  delete = async ({ workingScheduleId }: ApiWorkingSchedulesWritableArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/working-schedules/${workingScheduleId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/working-schedules/${workingScheduleId}`,
      });
    }
  };
}
