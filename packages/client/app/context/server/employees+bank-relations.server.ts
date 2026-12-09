import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { EmployeeBankRelationsService } from "~/lib/services/employees+bank-relations.services";

export class EmployeeBankRelationsServer extends ServerLoader {
  #service = EmployeeBankRelationsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): EmployeeBankRelationsServer {
    return new EmployeeBankRelationsServer({
      context: "employees+bank-relations",
    });
  }

  async listBankRelationsByEmployeeId(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationsResponse"]>> {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the bank accounts of the employee",
        missingId: "Missing employee ID",
      },
      defaultSort: { field: "createdAt", direction: "desc" },
      filtersSchema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsFiltersQuerySchema,
      loaderWithIdFn: this.#service.list,
    });
  }

  async getBankRelation(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationResponse"]>> {
    const bankRelationId = args.params["bank-relation-id"];

    if (isEmptyString(bankRelationId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the bank account",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: bankRelationId }),
    });
  }
}
