import { useActionState, useState } from "react";
import { toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { WageRecurrence } from "@usenullish/nullish-schema/db";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseWageEditAction } from "~/context/form/wage-edit.form";
import {
  WageDatesFields,
  WageFields,
  WagePaid,
  WageRecurrenceField,
  WageTypeField,
  type WageTypeSummary,
  recurrenceFromWageType,
} from "~/components/payroll/employees/wages/wage-fields";
import { useWageValues } from "~/components/payroll/employees/wages/_wage-values.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const WageEdit = ({
  wage,
  wagesPath,
  wageTypes,
}: {
  wage: Api["Wages"]["Client"]["Wage"];
  wagesPath: string;
  wageTypes: WageTypeSummary[];
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const navigateBack = useNavigateBack();
  const wageValues = useWageValues({ wage });

  const editAction = buildUseWageEditAction({ wage });

  const [startOn, setStartOn] = useState(toLocalDateString(wage.startOn));

  const [wageType, setWageType] = useState(() =>
    wageTypes.find(({ wageType: { id } }) => id === wage.wageTypeId),
  );
  const [recurrence, setRecurrence] = useState(wage.recurrence);

  const newPeriod =
    recurrence === WageRecurrence.MONTHLY && startOn > toLocalDateString(wage.startOn);

  const editWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await editAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.wages.toast.update_success });

        await navigateBack({ fallback: wagesPath });
      }

      return state;
    },
    errorMsg: i18n.wages.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    editWithToastAction,
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="version" value={wage.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.wages.text.edit_title}</h1>

        <WageTypeField
          wage={wage}
          wageTypes={wageTypes}
          disabled={newPeriod}
          onWageTypeChange={(wageType) => {
            setWageType(wageType);
            setRecurrence(recurrenceFromWageType(wageType));
          }}
        />

        <WageFields {...wageValues} />

        <WageRecurrenceField
          wageType={wageType}
          recurrence={recurrence}
          onRecurrenceChange={setRecurrence}
        />

        <WageDatesFields
          wage={wage}
          recurrence={recurrence}
          onStartOnChange={setStartOn}
          endOnDisabled={newPeriod}
        />

        <WagePaid {...wageValues} recurrence={recurrence} />

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
