import type { Cookie } from "~/lib/schemas/cookie";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ApiProfilesSsr } from "~/lib/api/clients+profiles.ssr.api";
import type {
  ApiClientsGetByIdArgs,
  ApiProfilesGetByIdArgs,
  ApiWithClientIdArgs,
} from "~/lib/api/_clients";
import { ApiProfiles } from "~/lib/api/clients+profiles.api";
import { Service } from "./_services";

export class ProfilesService extends Service {
  private constructor() {
    super();
  }

  static create(): ProfilesService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiClientsGetByIdArgs &
    ApiListArgs): Promise<Result<Api["Profiles"]["Client"]["GetProfilesResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiProfilesSsr.create({ cookie }).list(rest);
    });
  };

  submit = async ({
    clientId,
    profile,
  }: {
    clientId: ApiWithClientIdArgs["clientId"];
    profile: Api["Profiles"]["Client"]["CreateProfileBody"];
  }): Promise<Result<Api["Profiles"]["Client"]["CreateProfileResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiProfiles.create().submit({ body: profile, clientId });
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiProfilesGetByIdArgs): Promise<Result<Api["Profiles"]["Client"]["GetProfileResponse"]>> => {
    return await tryCatch(async () => {
      return await ApiProfilesSsr.create({ cookie }).getById({ id });
    });
  };

  update = async ({
    values: body,
    ...rest
  }: {
    values: Api["Profiles"]["Client"]["UpdateProfileBody"];
  } & ApiProfilesGetByIdArgs): Promise<
    Result<Api["Profiles"]["Client"]["UpdateProfileResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiProfiles.create().update({ ...rest, body });
    });
  };

  delete = async ({ id }: ApiProfilesGetByIdArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiProfiles.create().delete({ id });
    });
  };
}
