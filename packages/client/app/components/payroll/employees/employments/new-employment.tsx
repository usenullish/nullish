import { useActionState, useState } from "react";
import { Navigate, type NavigateProps } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { Tabs, TabsList, TabsTrigger } from "~/ui/components/tabs";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewEmploymentAction } from "~/context/form/new-employment.form";
import { EmploymentFields } from "~/components/payroll/employees/employments/employment-fields";
import { EmployeesLimitAlert } from "~/components/payroll/employees/new/employees-limit-alert";
import { PositionFields } from "~/components/payroll/employees/positions/position-fields";
import type { ApiWithEmployeeIdArgs } from "~/lib/api/_employees";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const TAB_CLASS = "h-full flex-none group-data-horizontal/tabs:after:-bottom-px";

export const NewEmployment = ({
  employeeId,
  organizationId,
  workingSchedules,
  redirectTo,
  withTitle = true,
  advanced = true,
}: ApiWithEmployeeIdArgs & {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  workingSchedules: Api["WorkingSchedules"]["Client"]["WorkingSchedule"][];
  redirectTo?: Pick<NavigateProps, "to" | "state">;
  withTitle?: boolean;
  advanced?: boolean;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();

  const [moreOptions, setMoreOptions] = useState(false);

  const createAction = buildUseNewEmploymentAction({ employeeId, organizationId });

  const createWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await createAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.employments.toast.create_success });
      }

      return state;
    },
    errorMsg: i18n.employments.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createWithToastAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return (
      <Navigate
        {...(redirectTo ?? {
          to: PayrollPath.create({ organizationId }).toEmployee({
            employeeId,
            path: "/employments",
          }),
        })}
      />
    );
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      {withTitle && <EmployeesLimitAlert className="mb-8" />}

      <FieldGroup>
        {withTitle && <h1 className="text-xs font-medium">{i18n.employments.action.add}</h1>}

        {advanced && (
          <Tabs value={moreOptions} onValueChange={(value) => setMoreOptions(value === true)}>
            <TabsList variant="line" className="-ml-1.5 w-full justify-start gap-2 p-0">
              <TabsTrigger value={false} className={TAB_CLASS}>
                {i18n.contributions.label.general}
              </TabsTrigger>
              <TabsTrigger value={true} className={TAB_CLASS}>
                {i18n.contributions.label.more_options}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        )}

        <EmploymentFields showMain={!moreOptions} showMore={moreOptions} />

        <div hidden={moreOptions} className="flex flex-col gap-5">
          <PositionFields workingSchedules={workingSchedules} />
        </div>

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.employments.create)}>
            {pending ? i18n.employments.state.adding : i18n.employments.action.add}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
