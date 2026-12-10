import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import type { Option } from "@usenullish/nullish-common";
import { EmploymentContributionsService } from "~/lib/services/employments+contributions.services";

export class EmploymentContributionsServer extends ServerLoader {
  #service = EmploymentContributionsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): EmploymentContributionsServer {
    return new EmploymentContributionsServer({
      context: "employments+contributions",
    });
  }

  async listAllByEmploymentId({
    args,
    employmentId,
  }: {
    args: LoaderFunctionArgs;
  } & ApiWithEmploymentIdArgs): Promise<
    Option<Api["EmploymentContributions"]["Client"]["GetEmploymentContributionsResponse"]>
  > {
    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the contributions of the employment",
      loaderFn: async ({ cookie }) => await this.#service.listAll({ cookie, employmentId }),
    });
  }
}
