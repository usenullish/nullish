import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { FORM_SETTINGS, readProfileFormFields } from "~/context/form/_profile.form";
import { ProfilesService } from "~/lib/services/clients+profiles.services";
import type { ApiProfilesGetByIdArgs } from "~/lib/api/_clients";

const { profile, settings, accounts } = ApiSchema.Profiles.UpdateProfileRequestSchema.shape;

const [UpdateSettingsSchema, NewSettingsSchema] = settings.unwrap().options;
const [UpdateAccountSchema, NewAccountSchema] = accounts.element.options;

const FORM_VERSION = { version: z.coerce.number() };

const FormProfileEditSchema = z.strictObject({
  profile: profile.extend(FORM_VERSION),
  settings: z
    .union([
      UpdateSettingsSchema.extend({ ...FORM_SETTINGS, ...FORM_VERSION }),
      NewSettingsSchema.extend(FORM_SETTINGS),
    ])
    .nullable(),
  accounts: z.array(z.union([UpdateAccountSchema.extend(FORM_VERSION), NewAccountSchema])),
});

export const buildUseProfileEditAction = ({ id }: ApiProfilesGetByIdArgs): UseActionStateFn => {
  const useProfileEditAction: UseActionStateFn = async (_prevState, formData) => {
    const { profile, ...rest } = readProfileFormFields({ formData });

    const values = FormProfileEditSchema.parse({
      ...rest,
      profile: { ...profile, version: formData.get("version") },
    });

    const result = await ProfilesService.create().update({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useProfileEditAction;
};
