import * as z from "zod";
import type { LoaderFunctionArgs } from "react-router";
import { PreferenceCookie } from "~/kit/utils/preference-cookie.utils";

const PrivacySchema = z.strictObject({
  enabled: z.boolean().default(false),
});
export type Privacy = z.infer<typeof PrivacySchema>;

export const DEFAULT_NO_PRIVACY: Privacy = { enabled: false };

const privacyCookie = PreferenceCookie.create({ name: "nullish-privacy", schema: PrivacySchema });

export const initPrivacy = async (args: LoaderFunctionArgs): Promise<Privacy> =>
  (await privacyCookie.read(args)) ?? DEFAULT_NO_PRIVACY;

export const savePrivacy = async ({ privacy }: { privacy: Privacy }) => {
  await privacyCookie.save(privacy);
};
