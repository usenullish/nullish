import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteProfile } from "~/components/billing/clients/delete/delete-profile";
import { useOrganization } from "~/context/contexts/organization.context";
import { BillingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ProfileActions = ({
  profile,
  clientId,
}: {
  profile: NonNullable<Api["Profiles"]["Client"]["GetProfileResponse"]["profile"]>;
  clientId: NonNullable<Api["Clients"]["Client"]["GetClientResponse"]["client"]>["id"];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={profile.profile}
      testId={testIds.profiles.actions}
      items={
        <WriteGuard>
          <DropdownMenuItem
            render={
              <Link
                to={BillingPath.create({ organizationId: organization.id }).to({
                  path: `/clients/${clientId}/profiles/${profile.profile.id}/edit`,
                })}
              />
            }
            {...testId(testIds.profiles.edit)}
          >
            {i18n.core.action.edit}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => setDeleteOpen(true)}
            {...testId(testIds.profiles.delete)}
          >
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeleteProfile profile={profile} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </RecordActions>
  );
};
