import { useActionState, useState } from "react";
import { toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useLocation, useNavigate } from "react-router";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUsePositionEditAction } from "~/context/form/position-edit.form";
import {
  PositionDatesFields,
  PositionFields,
} from "~/components/payroll/employees/positions/position-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const PositionEdit = ({
  position,
  employmentsPath,
  workingSchedules,
}: {
  position: Api["Positions"]["Client"]["Position"];
  employmentsPath: string;
  workingSchedules: Api["WorkingSchedules"]["Client"]["WorkingSchedule"][];
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const navigate = useNavigate();
  const location = useLocation();

  const editAction = buildUsePositionEditAction({ position });

  const [startOn, setStartOn] = useState(toLocalDateString(position.startOn));

  const newPeriod = startOn > toLocalDateString(position.startOn);

  const editWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await editAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.positions.toast.update_success });

        await (location.key === "default" ? navigate(employmentsPath) : navigate(-1));
      }

      return state;
    },
    errorMsg: i18n.positions.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    editWithToastAction,
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="version" value={position.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.positions.text.edit_title}</h1>

        <PositionDatesFields
          position={position}
          onStartOnChange={setStartOn}
          endOnDisabled={newPeriod}
        />

        <PositionFields position={position} workingSchedules={workingSchedules} />

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
