import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { ProfilesService } from "~/lib/services/clients+profiles.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const DeleteProfile = ({
  profile,
  open,
  onOpenChange,
}: {
  profile: NonNullable<Api["Profiles"]["Client"]["GetProfileResponse"]["profile"]>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => ProfilesService.create().delete({ id: profile.profile.id })}
      texts={{
        title: replacePlaceholders(i18n.billing_profiles.text.delete_title, {
          "{name}": profile.profile.name,
        }),
        description: i18n.billing_profiles.text.delete_description,
        success: i18n.billing_profiles.toast.delete_success,
        error: i18n.billing_profiles.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
      testId={`${testIds.profiles.delete}-confirm`}
    />
  );
};
