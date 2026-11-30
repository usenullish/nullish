import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiClientBillingSettingsSsr } from "~/lib/api/clients+billing+settings.ssr.api";
import { ApiClientBillingSettings } from "~/lib/api/clients+billing+settings.api";
import type {
  ApiClientBillingSettingsGetByIdArgs,
  ApiClientsGetByIdArgs,
  ApiWithClientIdArgs,
} from "~/lib/api/_clients";
import { Service } from "./_services";

export class ClientBillingSettingsService extends Service {
  private constructor() {
    super();
  }

  static create(): ClientBillingSettingsService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiClientsGetByIdArgs &
    ApiListArgs): Promise<
    Result<Api["ClientBillingSettings"]["Client"]["GetClientBillingSettingsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiClientBillingSettingsSsr.create({ cookie }).list(rest);
    });
  };

  submit = async ({
    clientId,
    values: body,
  }: {
    values: Api["ClientBillingSettings"]["Client"]["CreateClientBillingSettingBody"];
  } & ApiWithClientIdArgs): Promise<
    Result<Api["ClientBillingSettings"]["Client"]["CreateClientBillingSettingResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiClientBillingSettings.create().submit({ body, clientId });
    });
  };

  update = async ({
    values: body,
    id,
  }: {
    values: Api["ClientBillingSettings"]["Client"]["UpdateClientBillingSettingBody"];
  } & ApiClientBillingSettingsGetByIdArgs): Promise<
    Result<Api["ClientBillingSettings"]["Client"]["UpdateClientBillingSettingResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiClientBillingSettings.create().update({ id, body });
    });
  };
}
