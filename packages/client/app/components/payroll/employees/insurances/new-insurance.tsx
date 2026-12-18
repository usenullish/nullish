import { useActionState, useId, useState } from "react";
import type { To } from "react-router";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
import type { Nullable } from "@usenullish/nullish-common";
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
import {
  buildUseNewInsuranceAction,
  INSURANCE_PARAM,
  type Insurance,
  PENSION_INSURANCE,
} from "~/context/form/new-insurance.form";
import {
  IndividualContributionAmountDatesFields,
  IndividualContributionAmountFields,
} from "~/components/payroll/employees/insurances/individual-contribution-amount-fields";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const NewInsurance = ({
  employmentId,
  insurances,
  preselected,
  fallback,
}: ApiWithEmploymentIdArgs & {
  insurances: Insurance[];
  preselected: Nullable<string>;
  fallback: To;
}) => {
  const { i18n } = useI18n();
  const insuranceLabel = useInsuranceLabel();
  const navigateBack = useNavigateBack();
  const id = useId();

  const options = [
    ...insurances.map((insurance) => ({
      value: insurance.key,
      label: insuranceLabel(insurance),
    })),
    { value: PENSION_INSURANCE, label: i18n.lexicon.payroll.contributions.occupational_pension },
  ];

  const [selected, setSelected] = useState<Nullable<string>>(() =>
    options.some(({ value }) => value === preselected) ? preselected : null,
  );

  const newAction = buildUseNewInsuranceAction({ employmentId, insurances });

  const createAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await newAction(prevState, formData);

      if (state.name === "ready") {
        await navigateBack({ fallback });
      }

      return state;
    },
    errorMsg: i18n.insurances.toast.create_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(createAction, INIT_FORM_STATE);

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.insurances.action.add}</h1>

        <Field>
          <FieldLabel htmlFor={id}>
            {i18n.insurances.label.insurance} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Select
            items={options}
            name={INSURANCE_PARAM}
            value={selected}
            onValueChange={(value: Nullable<string>) => setSelected(value)}
            required
          >
            <SelectTrigger id={id} className="w-full">
              <SelectValue placeholder={i18n.insurances.label.choose} />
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

        {selected === PENSION_INSURANCE && (
          <>
            <IndividualContributionAmountFields />

            <IndividualContributionAmountDatesFields />
          </>
        )}

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.insurances.state.adding : i18n.insurances.action.add}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
