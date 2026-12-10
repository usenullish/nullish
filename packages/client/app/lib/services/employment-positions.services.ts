import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiEmploymentPositions } from "~/lib/api/employment-positions.api";
import { Service } from "./_services";

export class EmploymentPositionsService extends Service {
  private constructor() {
    super();
  }

  static create(): EmploymentPositionsService {
    return new this();
  }

  submit = async ({
    organizationId,
    employmentPosition: body,
  }: {
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
    employmentPosition: Api["EmploymentPosition"]["Client"]["CreateEmploymentPositionBody"];
  }): Promise<Result<Api["EmploymentPosition"]["Client"]["CreateEmploymentPositionResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiEmploymentPositions.create().submit({ body, organizationId });
    });
  };
}
