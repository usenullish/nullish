import { useActionState, useId, useState } from "react";
import { Navigate } from "react-router";
import { toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseEndEmploymentAction } from "~/context/form/end-employment.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const EndEmployment = ({
  employment,
  employmentsPath,
}: {
  employment: NonNullable<Api["Employments"]["Client"]["GetEmploymentResponse"]["employment"]>;
  employmentsPath: string;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const endOnId = useId();
  const [today] = useState(() => toLocalDateString(new Date()));

  const endAction = buildUseEndEmploymentAction({ id: employment.id });

  const endWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await endAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.employments.toast.end_success });
      }

      return state;
    },
    errorMsg: i18n.employments.toast.end_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    endWithToastAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return <Navigate to={employmentsPath} />;
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="version" value={employment.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.employments.text.end_title}</h1>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={endOnId}>
              {i18n.employments.label.end_on} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Input
              id={endOnId}
              name="endOn"
              type="date"
              min={toLocalDateString(employment.startOn)}
              defaultValue={today}
              autoFocus
              required
              {...testId(testIds.employments.endOn)}
            />
          </Field>
        </div>

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.employments.submitEnd)}>
            {pending ? i18n.employments.state.ending : i18n.employments.action.end}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
