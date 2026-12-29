import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { WageTypeFields } from "~/components/settings/payroll/wage-types/form/wage-type-fields";
import { VersionInput } from "~/components/core/version-input";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const WageTypeForm = ({
  onAction,
  pending,
  wageType,
  texts: { title, submit, submitting },
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  wageType?: Api["WageTypes"]["Client"]["WageType"];
  texts: { title: string; submit: string; submitting: string };
}) => (
  <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
    {wageType !== undefined && <VersionInput version={wageType.version} />}

    <FieldGroup>
      <h1 className="text-xs font-medium">{title}</h1>

      <WageTypeFields wageType={wageType} />

      <Field>
        <Button type="submit" disabled={pending}>
          {pending ? submitting : submit}
        </Button>
      </Field>
    </FieldGroup>
  </form>
);
