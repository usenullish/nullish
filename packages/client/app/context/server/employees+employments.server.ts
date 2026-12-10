import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { EmploymentsService } from "~/lib/services/employees+employments.services";

export class EmploymentsServer extends ServerLoader {
  #service = EmploymentsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): EmploymentsServer {
    return new EmploymentsServer({
      context: "employees+employments",
    });
  }

  async getLatestEmployment(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Employments"]["Client"]["GetEmploymentsResponse"]>> {
    return await this._loadWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the employment of the employee",
        missingId: "Missing employee ID",
      },
      loaderWithIdFn: (params) =>
        this.#service.list({
          ...params,
          query: {
            pagination: { limit: 1, offset: 0 },
            sort: { field: "startOn", direction: "desc" },
          },
          filters: { includeEnded: true },
        }),
    });
  }

  async getEmployment(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Employments"]["Client"]["GetEmploymentResponse"]>> {
    const employmentId = args.params["employment-id"];

    if (isEmptyString(employmentId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the employment",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: employmentId }),
    });
  }
}
