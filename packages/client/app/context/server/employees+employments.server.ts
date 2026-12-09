import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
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

  async listEmploymentsByEmployeeId(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Employments"]["Client"]["GetEmploymentsResponse"]>> {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the employments of the employee",
        missingId: "Missing employee ID",
      },
      defaultSort: { field: "startOn", direction: "desc" },
      filtersSchema: ApiSchema.Employments.GetEmploymentsFiltersQuerySchema,
      loaderWithIdFn: this.#service.list,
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
