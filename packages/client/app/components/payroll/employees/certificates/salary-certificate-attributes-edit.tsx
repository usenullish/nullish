import { type KeyboardEvent, useActionState, useId, useState } from "react";
import { Navigate, type NavigateProps } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Checkbox } from "~/ui/components/checkbox";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Textarea } from "~/ui/components/textarea";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseSalaryCertificateAttributesEditAction } from "~/context/form/salary-certificate-attributes-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";

const preventEnter = ($event: KeyboardEvent<HTMLTextAreaElement>) => {
  if ($event.key === "Enter") {
    $event.preventDefault();
  }
};

type CheckboxName = "freeTransport" | "canteenMeals" | "standardExpenses";

const CheckboxField = ({
  name,
  label,
  defaultChecked,
}: {
  name: CheckboxName;
  label: string;
  defaultChecked: boolean;
}) => {
  const id = useId();
  const [checked, setChecked] = useState(defaultChecked);

  return (
    <Field orientation="horizontal">
      <Checkbox id={id} checked={checked} onCheckedChange={setChecked} />
      <FieldLabel htmlFor={id} className="font-normal">
        {label}
      </FieldLabel>
      <input type="hidden" name={name} value={String(checked)} />
    </Field>
  );
};

export const SalaryCertificateAttributesEdit = ({
  attributes,
  redirectTo,
}: {
  attributes: Api["SalaryCertificateAttributes"]["Client"]["SalaryCertificateAttributes"];
  redirectTo: Pick<NavigateProps, "to" | "state">;
}) => {
  const { i18n } = useI18n();
  const fringeBenefitsId = useId();
  const remarksId = useId();

  const editAction = useActionWithNotifyError({
    action: buildUseSalaryCertificateAttributesEditAction({ id: attributes.id }),
    errorMsg: i18n.salary_certificates.toast.update_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    editAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return <Navigate {...redirectTo} />;
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="version" value={attributes.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.salary_certificates.text.edit}</h1>

        <CheckboxField
          name="freeTransport"
          label={i18n.salary_certificates.label.free_transport}
          defaultChecked={attributes.freeTransport}
        />

        <CheckboxField
          name="canteenMeals"
          label={i18n.salary_certificates.label.canteen_meals}
          defaultChecked={attributes.canteenMeals}
        />

        <CheckboxField
          name="standardExpenses"
          label={i18n.salary_certificates.label.standard_expenses}
          defaultChecked={attributes.standardExpenses}
        />

        <Field>
          <FieldLabel htmlFor={fringeBenefitsId}>
            {i18n.salary_certificates.label.fringe_benefits}
          </FieldLabel>
          <Textarea
            id={fringeBenefitsId}
            name="fringeBenefits"
            rows={2}
            onKeyDown={preventEnter}
            defaultValue={attributes.fringeBenefits ?? undefined}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={remarksId}>{i18n.salary_certificates.label.remarks}</FieldLabel>
          <Textarea
            id={remarksId}
            name="remarks"
            rows={2}
            onKeyDown={preventEnter}
            defaultValue={attributes.remarks ?? undefined}
          />
        </Field>

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
