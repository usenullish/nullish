import { useActionState, useId } from "react";
import { convertUlpsToString, isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { type FormState, INIT_FORM_STATE, type UseActionStateFn } from "~/context/form/form";
import { useCurrencyDecimals } from "~/kit/data/currencies.hooks";
import { amountStep } from "~/kit/utils/amount.utils";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const PayslipContributionEdit = ({
  editAction,
  field: { name, label, value },
  version,
  currency,
  payslipPath,
}: {
  editAction: UseActionStateFn;
  field: { name: "base" | "amount"; label: string; value: bigint };
  version: number;
  currency: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["currency"];
  payslipPath: string;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const navigateBack = useNavigateBack();
  const currencyDecimals = useCurrencyDecimals();
  const id = useId();

  const decimals = currencyDecimals(currency);

  const editWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await editAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.payslip_contributions.toast.update_success });

        await navigateBack({ fallback: payslipPath });
      }

      return state;
    },
    errorMsg: i18n.payslip_contributions.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    editWithToastAction,
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="version" value={version} />
      {!isNullish(decimals) && <input type="hidden" name="decimals" value={decimals} />}

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.payslip_contributions.text.edit_title}</h1>

        <Field>
          <FieldLabel htmlFor={id}>
            {label} ({currency}) <span aria-hidden="true">*</span>
          </FieldLabel>
          <Input
            id={id}
            name={name}
            type="number"
            className={NO_SPIN_BUTTON_CLASS}
            step={amountStep(decimals)}
            min="0"
            defaultValue={
              isNullish(decimals) ? undefined : convertUlpsToString({ ulps: value, decimals })
            }
            required
            {...testId(testIds.payslipContributions.value)}
          />
        </Field>

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.payslipContributions.save)}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
