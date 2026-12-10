import { useId } from "react";
import { isNullish, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { useI18n } from "~/kit/i18n/i18n.context";

export const EmploymentFields = ({
  employment,
}: {
  employment?: Pick<
    NonNullable<Api["Employments"]["Client"]["GetEmploymentResponse"]["employment"]>,
    "startOn" | "endOn"
  >;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  const fieldId = (name: string) => `${id}-${name}`;

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor={fieldId("startOn")}>
          {i18n.employments.label.start_on} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Input
          id={fieldId("startOn")}
          name="startOn"
          type="date"
          defaultValue={isNullish(employment) ? undefined : toLocalDateString(employment.startOn)}
          autoFocus
          required
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={fieldId("endOn")}>{i18n.employments.label.end_on}</FieldLabel>
        <Input
          id={fieldId("endOn")}
          name="endOn"
          type="date"
          defaultValue={
            isNullish(employment?.endOn) ? undefined : toLocalDateString(employment.endOn)
          }
        />
      </Field>
    </div>
  );
};
