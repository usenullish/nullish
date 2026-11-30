import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { ProfileFormFieldsSchema, readProfileFormFields } from "~/context/form/_profile.form";
import { ProfilesService } from "~/lib/services/clients+profiles.services";
import type { ApiProfilesGetByIdArgs } from "~/lib/api/_clients";

const FormProfileEditSchema = ApiSchema.Profiles.UpdateProfileRequestSchema.extend({
  ...ProfileFormFieldsSchema.shape,
  version: z.coerce.number(),
});

export const buildUseProfileEditAction = ({ id }: ApiProfilesGetByIdArgs): UseActionStateFn => {
  const useProfileEditAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormProfileEditSchema.parse({
      ...readProfileFormFields({ formData }),
      version: formData.get("version"),
    });

    const result = await ProfilesService.create().update({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useProfileEditAction;
};
