import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import type { Option } from "@usenullish/nullish-common";
import { ExemptionWaiversService } from "~/lib/services/employments+exemption-waivers.services";

export class ExemptionWaiversServer extends ServerLoader {
  #service = ExemptionWaiversService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): ExemptionWaiversServer {
    return new ExemptionWaiversServer({
      context: "employments+exemption-waivers",
    });
  }

  async listAllByEmploymentId({
    args,
    employmentId,
  }: {
    args: LoaderFunctionArgs;
  } & ApiWithEmploymentIdArgs): Promise<
    Option<Api["ExemptionWaivers"]["Client"]["GetExemptionWaiversResponse"]>
  > {
    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the exemption waivers of the employment",
      loaderFn: async ({ cookie }) => await this.#service.listAll({ cookie, employmentId }),
    });
  }
}
