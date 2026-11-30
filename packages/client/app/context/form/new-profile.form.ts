import type { Result } from "@usenullish/nullish-common";
import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { FORM_SETTINGS, readProfileFormFields } from "~/context/form/_profile.form";
import { ProfilesService } from "~/lib/services/clients+profiles.services";
import type { ApiWithClientIdArgs } from "~/lib/api/_clients";

interface SubmitProfileArgs {
  formData: FormData;
  clientId: ApiWithClientIdArgs["clientId"];
}

export const buildUseNewProfileAction = ({
  clientId,
}: Pick<SubmitProfileArgs, "clientId">): UseActionStateFn => {
  const useNewProfileAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitProfile({ formData, clientId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewProfileAction;
};

const FormCreateProfileSchema = ApiSchema.Profiles.CreateProfileRequestSchema.extend({
  settings: ApiSchema.Profiles.CreateProfileRequestSchema.shape.settings
    .unwrap()
    .extend(FORM_SETTINGS)
    .nullable(),
});

const submitProfile = async ({
  formData,
  clientId,
}: SubmitProfileArgs): Promise<Result<Api["Profiles"]["Client"]["CreateProfileResponse"]>> => {
  const profile = FormCreateProfileSchema.parse(readProfileFormFields({ formData }));

  return await ProfilesService.create().submit({ clientId, profile });
};
