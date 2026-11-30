import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { ProfilesService } from "~/lib/services/clients+profiles.services";

export class ProfilesServer extends ServerLoader {
  #service = ProfilesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): ProfilesServer {
    return new ProfilesServer({ context: "clients+profiles" });
  }

  async listProfilesByClientId(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Profiles"]["Client"]["GetProfilesResponse"]>> {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the billing profiles of the client",
        missingId: "Missing client ID",
      },
      defaultSort: { field: "createdAt", direction: "asc" },
      loaderWithIdFn: this.#service.list,
    });
  }

  async getProfile(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Profiles"]["Client"]["GetProfileResponse"]>> {
    const profileId = args.params["profile-id"];

    if (isEmptyString(profileId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the billing profile",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: profileId }),
    });
  }
}
