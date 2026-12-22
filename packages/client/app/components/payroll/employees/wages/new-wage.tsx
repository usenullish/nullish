import { useActionState, useState } from "react";
import { Navigate, type NavigateProps } from "react-router";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewWageAction } from "~/context/form/new-wage.form";
import {
  WageDatesFields,
  WageFields,
  WagePaid,
  WageRecurrenceField,
  WageTypeField,
  type WageTypeSummary,
  findDefaultWageTypeSummary,
  recurrenceFromWageType,
} from "~/components/payroll/employees/wages/wage-fields";
import { useWageValues } from "~/components/payroll/employees/wages/_wage-values.hooks";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const NewWage = ({
  employmentId,
  startOn,
  wageTypes,
  redirectTo,
  withTitle = true,
}: ApiWithEmploymentIdArgs & {
  startOn?: Date;
  wageTypes: WageTypeSummary[];
  redirectTo: Pick<NavigateProps, "to" | "state">;
  withTitle?: boolean;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const wageValues = useWageValues({});
  const [wageType, setWageType] = useState(() => findDefaultWageTypeSummary(wageTypes));
  const [recurrence, setRecurrence] = useState(() => recurrenceFromWageType(wageType));

  const createAction = buildUseNewWageAction({ employmentId });

  const createWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await createAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.wages.toast.create_success });
      }

      return state;
    },
    errorMsg: i18n.wages.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createWithToastAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return <Navigate {...redirectTo} />;
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        {withTitle && <h1 className="text-xs font-medium">{i18n.wages.action.add}</h1>}

        <WageTypeField
          wageTypes={wageTypes}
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
          wage={startOn === undefined ? undefined : { startOn, endOn: null }}
          recurrence={recurrence}
        />

        <WagePaid {...wageValues} recurrence={recurrence} />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.wages.create)}>
            {pending ? i18n.wages.state.adding : i18n.wages.action.add}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
