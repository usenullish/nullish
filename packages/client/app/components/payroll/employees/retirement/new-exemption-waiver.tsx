import { useActionState, useId } from "react";
import { Navigate, type NavigateProps } from "react-router";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewExemptionWaiverAction } from "~/context/form/new-exemption-waiver.form";
import type { Api } from "@usenullish/nullish-schema/server";
import { isNullish } from "@usenullish/nullish-common";
import { useEmployee } from "~/context/contexts/employee.context";
import {
  exemptionWaiverYears,
  retirementYear,
} from "~/components/payroll/employees/retirement/_retirement";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const NewExemptionWaiver = ({
  employment,
  waivers,
  settings,
  currentYear,
  redirectTo,
}: {
  employment: Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];
  waivers: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"][];
  settings: Api["StatutorySettings"]["Client"]["StatutorySetting"][];
  currentYear: number;
  redirectTo: Pick<NavigateProps, "to" | "state">;
}) => {
  const { i18n } = useI18n();
  const id = useId();
  const employee = useEmployee();

  const retiresIn = retirementYear({ bornOn: employee.bornOn, settings });

  const createAction = useActionWithNotifyError({
    action: buildUseNewExemptionWaiverAction({ employmentId: employment.id }),
    errorMsg: i18n.retirement.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready" || isNullish(retiresIn)) {
    return <Navigate {...redirectTo} />;
  }

  const years = exemptionWaiverYears({
    retirementYear: retiresIn,
    employment,
    waivers,
    currentYear,
  });

  const options = years.map((year) => ({ value: `${year}`, label: `${year}` }));

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.retirement.action.add}</h1>

        <Field>
          <FieldLabel htmlFor={id}>
            {i18n.retirement.label.year} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Select items={options} name="year" required>
            <SelectTrigger id={id} className="w-full">
              <SelectValue placeholder={i18n.retirement.label.choose} />
            </SelectTrigger>
            <SelectContent>
              {options.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.retirement.state.adding : i18n.retirement.action.add}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
