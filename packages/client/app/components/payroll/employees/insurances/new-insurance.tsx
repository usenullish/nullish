import { useActionState, useId, useState } from "react";
import { Navigate, type NavigateProps } from "react-router";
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
import { buildUseNewInsuranceAction, PENSION_INSURANCE } from "~/context/form/new-insurance.form";
import { type Contract, contractKey } from "~/context/form/employment-contributions.form";
import {
  IndividualContributionAmountDatesFields,
  IndividualContributionAmountFields,
} from "~/components/payroll/employees/insurances/individual-contribution-amount-fields";
import { useContractName } from "~/components/payroll/employees/insurances/insurance-contracts";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const NewInsurance = ({
  employmentId,
  contracts,
  redirectTo,
}: ApiWithEmploymentIdArgs & {
  contracts: Contract[];
  redirectTo: Pick<NavigateProps, "to" | "state">;
}) => {
  const { i18n } = useI18n();
  const contractName = useContractName();
  const id = useId();

  const [insurance, setInsurance] = useState<Nullable<string>>(null);

  const createAction = useActionWithNotifyError({
    action: buildUseNewInsuranceAction({ employmentId, contracts }),
    errorMsg: i18n.insurances.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return <Navigate {...redirectTo} />;
  }

  const insurances = [
    ...contracts.map((contract) => ({
      value: contractKey(contract),
      label: contractName(contract),
    })),
    { value: PENSION_INSURANCE, label: i18n.insurances.text.pension },
  ];

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.insurances.action.add}</h1>

        <Field>
          <FieldLabel htmlFor={id}>
            {i18n.insurances.label.insurance} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Select
            items={insurances}
            name="insurance"
            value={insurance}
            onValueChange={(value: Nullable<string>) => setInsurance(value)}
            required
          >
            <SelectTrigger id={id} className="w-full">
              <SelectValue placeholder={i18n.insurances.label.choose} />
            </SelectTrigger>
            <SelectContent>
              {insurances.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {insurance === PENSION_INSURANCE && (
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
