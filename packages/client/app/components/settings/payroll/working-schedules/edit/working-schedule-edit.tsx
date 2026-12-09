import type { Api } from "@usenullish/nullish-schema/server";
import { useActionState } from "react";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { WorkingScheduleForm } from "~/components/settings/payroll/working-schedules/form/working-schedule-form";
import { buildUseWorkingScheduleEditAction } from "~/context/form/working-schedule-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

export const WorkingScheduleEdit = ({
  workingSchedule,
  organizationId,
}: {
  workingSchedule: Api["WorkingSchedules"]["Client"]["WorkingSchedule"];
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const editAction = useActionWithNotifyError({
    action: buildUseWorkingScheduleEditAction({ workingScheduleId: workingSchedule.id }),
    errorMsg: i18n.working_schedules.toast.update_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    editAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return (
      <Navigate
        to={PayrollPath.create({ organizationId }).to({ path: "/settings/working-schedules" })}
      />
    );
  }

  return (
    <WorkingScheduleForm
      onAction={onAction}
      pending={pending}
      workingSchedule={workingSchedule}
      texts={{
        title: i18n.working_schedules.text.edit,
        submit: i18n.core.action.save,
        submitting: i18n.core.state.saving,
      }}
    />
  );
};
