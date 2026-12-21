import { useActionState, useId } from "react";
import type { To } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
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
import { buildUseNewInsuranceAction, INSURANCE_PARAM } from "~/context/form/new-insurance.form";
import {
  availableInsurances,
  insurancesFromRates,
} from "~/components/payroll/employees/insurances/_insurances";
import { NoInsurances } from "~/components/payroll/employees/insurances/no-insurances";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const NewInsurance = ({
  employmentId,
  rates,
  contributions,
  fallback,
}: ApiWithEmploymentIdArgs & {
  rates: Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"][];
  contributions: Api["EmploymentContributions"]["Client"]["EmploymentContribution"][];
  fallback: To;
}) => {
  const { i18n } = useI18n();
  const insuranceLabel = useInsuranceLabel();
  const navigateBack = useNavigateBack();
  const id = useId();

  const allInsurances = insurancesFromRates(rates);
  const insurances = availableInsurances({ insurances: allInsurances, contributions });

  const options = insurances.map((insurance) => ({
    value: insurance.key,
    label: insuranceLabel(insurance),
  }));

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

  if (insurances.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 py-10">
        <h1 className="text-xs font-medium">{i18n.insurances.action.add}</h1>

        {allInsurances.length === 0 ? (
          <NoInsurances />
        ) : (
          <p className="text-xs text-muted-foreground">{i18n.insurances.text.none_left}</p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.insurances.action.add}</h1>

        <Field>
          <FieldLabel htmlFor={id}>
            {i18n.insurances.label.insurance} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Select items={options} name={INSURANCE_PARAM} required>
            <SelectTrigger
              id={id}
              className="w-full"
              {...testId(testIds.employeeInsurances.insurance)}
            >
              <SelectValue placeholder={i18n.insurances.label.choose} />
            </SelectTrigger>
            <SelectContent>
              {options.map(({ value, label }) => (
                <SelectItem
                  key={value}
                  value={value}
                  {...testId(`${testIds.employeeInsurances.insurance}-${value}`)}
                >
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.employeeInsurances.create)}>
            {pending ? i18n.insurances.state.adding : i18n.insurances.action.add}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
