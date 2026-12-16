import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { SalaryCertificateSummariesService } from "~/lib/services/employees+salary-certificate-summaries.services";
import { SalaryCertificateAttributesService } from "~/lib/services/salary-certificate-attributes.services";

export class EmployeeSalaryCertificatesServer extends ServerLoader {
  #summariesService = SalaryCertificateSummariesService.create();
  #attributesService = SalaryCertificateAttributesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): EmployeeSalaryCertificatesServer {
    return new EmployeeSalaryCertificatesServer({
      context: "employees+salary-certificates",
    });
  }

  async listSalaryCertificateSummariesByEmployeeId(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<Api["SalaryCertificateSummaries"]["Client"]["GetSalaryCertificateSummariesResponse"]>
  > {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the salary certificates of the employee",
        missingId: "Missing employee ID",
      },
      defaultSort: { field: "year", direction: "desc" },
      loaderWithIdFn: this.#summariesService.list,
    });
  }

  async getSalaryCertificateAttributes(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<Api["SalaryCertificateAttributes"]["Client"]["GetSalaryCertificateAttributesResponse"]>
  > {
    const attributesId = args.params["attributes-id"];

    if (isEmptyString(attributesId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the attributes of the salary certificate",
      loaderFn: async ({ cookie }) =>
        await this.#attributesService.getById({ cookie, id: attributesId }),
    });
  }
}
