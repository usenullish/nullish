import { useActionState, useId } from "react";
import { Navigate } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseChangePositionAction } from "~/context/form/change-position.form";
import { PositionFields } from "~/components/payroll/employees/positions/position-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const ChangePosition = ({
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
  const startOnId = useId();

  const changeAction = buildUseChangePositionAction({ id: position.id });

  const changeWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await changeAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.positions.toast.change_success });
      }

      return state;
    },
    errorMsg: i18n.positions.toast.change_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    changeWithToastAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return <Navigate to={employmentsPath} />;
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.positions.text.change_title}</h1>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={startOnId}>
              {i18n.positions.label.start_on} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Input id={startOnId} name="startOn" type="date" autoFocus required />
          </Field>
        </div>

        <PositionFields position={position} workingSchedules={workingSchedules} />

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.positions.state.changing : i18n.positions.action.change}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
