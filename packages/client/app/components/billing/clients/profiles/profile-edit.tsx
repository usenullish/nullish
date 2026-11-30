import { useActionState } from "react";
import type { Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useLocation, useNavigate } from "react-router";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { ProfileFields } from "~/components/billing/clients/profiles/profile-fields";
import { buildUseProfileEditAction } from "~/context/form/profile-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ProfileEdit = ({
  profile,
  profilesPath,
  vatRates,
  bankRelations,
  defaultIncome,
}: {
  profile: NonNullable<Api["Profiles"]["Client"]["GetProfileResponse"]["profile"]>;
  profilesPath: string;
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  bankRelations: Api["BankRelations"]["Client"]["BankRelation"][];
  defaultIncome: Option<Api["SystemAccounts"]["Client"]["SystemAccount"]>;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const navigate = useNavigate();
  const location = useLocation();

  const editAction = buildUseProfileEditAction({ id: profile.profile.id });

  const editWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await editAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.billing_profiles.toast.update_success });

        await (location.key === "default" ? navigate(profilesPath) : navigate(-1));
      }

      return state;
    },
    errorMsg: i18n.billing_profiles.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    editWithToastAction,
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="version" value={profile.profile.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.billing_profiles.text.edit_title}</h1>

        <ProfileFields
          profile={profile}
          vatRates={vatRates}
          bankRelations={bankRelations}
          defaultIncome={defaultIncome}
        />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.profiles.save)}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
