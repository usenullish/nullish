import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { EmployeeAgesService } from "~/lib/services/employee-ages.services";

export class EmployeeAgesServer extends ServerLoader {
  #service = EmployeeAgesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): EmployeeAgesServer {
    return new EmployeeAgesServer({ context: "employee-ages" });
  }

  async getEmployeeAge(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["EmployeeAges"]["Client"]["GetEmployeeAgeResponse"]>> {
    return await this._loadNestedWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the ages of the employee",
        missingId: "Missing employee ID",
      },
      loaderWithIdsFn: this.#service.getById,
    });
  }
}
