import { useId, useState } from "react";
import { isNullish, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Checkbox } from "~/ui/components/checkbox";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const EmploymentFields = ({
  employment,
  showMain = true,
  showMore = false,
}: {
  employment?: Pick<
    NonNullable<Api["Employments"]["Client"]["GetEmploymentResponse"]["employment"]>,
    "startOn" | "endOn"
  >;
  showMain?: boolean;
  showMore?: boolean;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  const [statutoryContributionsExempt, setStatutoryContributionsExempt] = useState(false);

  const fieldId = (name: string) => `${id}-${name}`;

  return (
    <>
      <div hidden={!showMain} className="grid grid-cols-2 gap-4">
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
            {...testId(testIds.employments.startOn)}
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

      <div hidden={!showMore}>
        <Field orientation="horizontal">
          <Checkbox
            id={fieldId("statutoryContributionsExempt")}
            checked={statutoryContributionsExempt}
            onCheckedChange={setStatutoryContributionsExempt}
          />
          <FieldLabel htmlFor={fieldId("statutoryContributionsExempt")} className="font-normal">
            {i18n.employments.label.statutory_contributions_exempt}
          </FieldLabel>
          <input
            type="hidden"
            name="statutoryContributionsExempt"
            value={String(statutoryContributionsExempt)}
          />
        </Field>
      </div>
    </>
  );
};
