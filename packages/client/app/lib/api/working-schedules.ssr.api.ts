import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiWorkingSchedulesGetByIdArgs } from "~/lib/api/_working-schedules";

export class ApiWorkingSchedulesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiWorkingSchedulesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    orgId,
    query,
  }: ApiOrganizationsGetByIdArgs & ApiListArgs): Promise<
    Api["WorkingSchedules"]["Client"]["GetWorkingSchedulesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/working-schedules?${this.listSearchParams({ query })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /organizations/${orgId}/payroll/working-schedules`,
      });
    }

    return ApiSchema.WorkingSchedules.GetWorkingSchedulesResponseSchema.parse(
      await response.json(),
    );
  };

  getById = async ({
    id,
  }: ApiWorkingSchedulesGetByIdArgs): Promise<
    Api["WorkingSchedules"]["Client"]["GetWorkingScheduleResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/working-schedules/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/working-schedules/${id}`,
      });
    }

    return ApiSchema.WorkingSchedules.GetWorkingScheduleResponseSchema.parse(await response.json());
  };
}
