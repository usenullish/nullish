import { type KeyboardEvent, useActionState, useId, useState } from "react";
import { Navigate, type NavigateProps } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { SalaryCertificateMarker } from "@usenullish/nullish-schema/db";
import { Button } from "~/ui/components/button";
import { Checkbox } from "~/ui/components/checkbox";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Textarea } from "~/ui/components/textarea";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseSalaryCertificateAttributesEditAction } from "~/context/form/salary-certificate-attributes-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormAction } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";
import { VersionInput } from "~/components/core/version-input";

const preventEnter = ($event: KeyboardEvent<HTMLTextAreaElement>) => {
  if ($event.key === "Enter") {
    $event.preventDefault();
  }
};

const MarkerField = ({
  marker,
  label,
  defaultChecked,
}: {
  marker: SalaryCertificateMarker;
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
      {checked && <input type="hidden" name="markers" value={marker} />}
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
  const otherBenefitsId = useId();
  const remarksId = useId();

  const editAction = useFormAction({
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
      <VersionInput version={attributes.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.salary_certificates.text.edit}</h1>

        {Object.values(SalaryCertificateMarker).map((marker) => (
          <MarkerField
            key={marker}
            marker={marker}
            label={i18n.salary_certificates.label[marker]}
            defaultChecked={attributes.markers.includes(marker)}
          />
        ))}

        <Field>
          <FieldLabel htmlFor={otherBenefitsId}>
            {i18n.salary_certificates.label.other_benefits}
          </FieldLabel>
          <Textarea
            id={otherBenefitsId}
            name="otherBenefits"
            rows={2}
            onKeyDown={preventEnter}
            defaultValue={attributes.otherBenefits ?? undefined}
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
            {...testId(testIds.salaryCertificates.remarks)}
          />
        </Field>

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.salaryCertificates.save)}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
