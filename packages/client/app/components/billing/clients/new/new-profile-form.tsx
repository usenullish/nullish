import type { Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { ProfileFields } from "~/components/billing/clients/profiles/profile-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const NewProfileForm = ({
  onAction,
  pending,
  vatRates,
  bankRelations,
  defaultIncome,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  bankRelations: Api["BankRelations"]["Client"]["BankRelation"][];
  defaultIncome: Option<Api["SystemAccounts"]["Client"]["SystemAccount"]>;
}) => {
  const { i18n } = useI18n();

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.billing_profiles.action.create}</h1>

        <ProfileFields
          vatRates={vatRates}
          bankRelations={bankRelations}
          defaultIncome={defaultIncome}
        />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.profiles.create)}>
            {pending ? i18n.billing_profiles.state.creating : i18n.billing_profiles.action.create}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
