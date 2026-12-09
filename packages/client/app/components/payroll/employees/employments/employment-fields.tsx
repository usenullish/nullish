import { useId, useState } from "react";
import { isNullish, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { WorkingTime } from "@usenullish/nullish-schema/db";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useI18n } from "~/kit/i18n/i18n.context";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";

const DEFAULT_ACTIVITY_RATE = 100;

export const EmploymentFields = ({
  employment,
}: {
  employment?: NonNullable<Api["Employments"]["Client"]["GetEmploymentResponse"]["employment"]>;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  const fieldId = (name: string) => `${id}-${name}`;

  const [workingTime, setWorkingTime] = useState<WorkingTime>(
    employment?.workingTime ?? WorkingTime.STEADY,
  );

  const workingTimes = Object.values(WorkingTime).map((value) => ({
    value,
    label: i18n.employments.working_time[value],
  }));

  return (
    <>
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

      <Field>
        <FieldLabel htmlFor={fieldId("workingTime")}>
          {i18n.employments.label.working_time} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Select
          items={workingTimes}
          name="workingTime"
          value={workingTime}
          onValueChange={(value) => setWorkingTime(value as WorkingTime)}
          required
        >
          <SelectTrigger id={fieldId("workingTime")} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {workingTimes.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      {workingTime === WorkingTime.STEADY && (
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={fieldId("activityRate")}>
              {i18n.employments.label.activity_rate} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Input
              id={fieldId("activityRate")}
              name="activityRate"
              type="number"
              className={NO_SPIN_BUTTON_CLASS}
              step="0.01"
              min="0.01"
              defaultValue={
                isNullish(employment)
                  ? DEFAULT_ACTIVITY_RATE
                  : (employment.activityRate ?? undefined)
              }
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={fieldId("weeklyHours")}>
              {i18n.employments.label.weekly_hours} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Input
              id={fieldId("weeklyHours")}
              name="weeklyHours"
              type="number"
              className={NO_SPIN_BUTTON_CLASS}
              step="0.01"
              min="0.01"
              max="168"
              defaultValue={employment?.weeklyHours ?? undefined}
              required
            />
          </Field>
        </div>
      )}
    </>
  );
};
