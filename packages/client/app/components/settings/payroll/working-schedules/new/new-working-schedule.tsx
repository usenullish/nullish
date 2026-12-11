import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { useLocation, useNavigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { WorkingScheduleForm } from "~/components/settings/payroll/working-schedules/form/working-schedule-form";
import { buildUseNewWorkingScheduleAction } from "~/context/form/new-working-schedule.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

export const NewWorkingSchedule = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const newAction = buildUseNewWorkingScheduleAction({ organizationId });

  const createAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await newAction(prevState, formData);

      if (state.name === "ready") {
        await (location.key === "default"
          ? navigate(
              PayrollPath.create({ organizationId }).to({ path: "/settings/working-schedules" }),
            )
          : navigate(-1));
      }

      return state;
    },
    errorMsg: i18n.working_schedules.toast.create_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(createAction, INIT_FORM_STATE);

  return (
    <WorkingScheduleForm
      onAction={onAction}
      pending={pending}
      texts={{
        title: i18n.working_schedules.action.create,
        submit: i18n.working_schedules.action.create,
        submitting: i18n.working_schedules.state.creating,
      }}
    />
  );
};
