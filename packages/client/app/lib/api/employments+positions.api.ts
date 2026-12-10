import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiPositionsGetByIdArgs } from "~/lib/api/_employees";

export class ApiPositions extends AppApi {
  static create(): ApiPositions {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  change = async ({
    id,
    body,
  }: {
    body: Api["Positions"]["Client"]["ChangePositionBody"];
  } & ApiPositionsGetByIdArgs): Promise<Api["Positions"]["Client"]["ChangePositionResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/positions/${id}/change`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.PositionsChange.ChangePositionRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/positions/${id}/change`,
      });
    }

    const result = await response.json();

    return ApiSchema.PositionsChange.ChangePositionResponseSchema.parse(result);
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["Positions"]["Client"]["UpdatePositionBody"];
  } & ApiPositionsGetByIdArgs): Promise<Api["Positions"]["Client"]["UpdatePositionResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/positions/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Positions.UpdatePositionRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/positions/${id}`,
      });
    }

    const result = await response.json();

    return ApiSchema.Positions.UpdatePositionResponseSchema.parse(result);
  };

  delete = async ({ id }: ApiPositionsGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/positions/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/positions/${id}`,
      });
    }
  };
}
