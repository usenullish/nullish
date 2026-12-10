import { useActionState, useState } from "react";
import { toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useLocation, useNavigate } from "react-router";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseIndividualContributionAmountEditAction } from "~/context/form/individual-contribution-amount-edit.form";
import {
  IndividualContributionAmountDatesFields,
  IndividualContributionAmountFields,
} from "~/components/payroll/employees/insurances/individual-contribution-amount-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const IndividualContributionAmountEdit = ({
  amount,
  insurancesPath,
}: {
  amount: Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];
  insurancesPath: string;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const navigate = useNavigate();
  const location = useLocation();

  const editAction = buildUseIndividualContributionAmountEditAction({ amount });

  const [startOn, setStartOn] = useState(toLocalDateString(amount.startOn));

  const newPeriod = startOn > toLocalDateString(amount.startOn);

  const editWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await editAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.insurances.toast.update_success });

        await (location.key === "default" ? navigate(insurancesPath) : navigate(-1));
      }

      return state;
    },
    errorMsg: i18n.insurances.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    editWithToastAction,
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="version" value={amount.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.insurances.text.edit_title}</h1>

        <IndividualContributionAmountFields amount={amount} payerAndCodeDisabled={newPeriod} />

        <IndividualContributionAmountDatesFields
          amount={amount}
          onStartOnChange={setStartOn}
          endOnDisabled={newPeriod}
        />

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
