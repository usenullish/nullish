import { useId } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { useI18n } from "~/kit/i18n/i18n.context";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const WorkingScheduleFields = ({
  workingSchedule,
}: {
  workingSchedule?: Api["WorkingSchedules"]["Client"]["WorkingSchedule"];
}) => {
  const { i18n } = useI18n();

  const weeklyHoursId = useId();
  const descriptionId = useId();

  return (
    <div className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor={weeklyHoursId}>
          {i18n.working_schedules.label.weekly_hours} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Input
          id={weeklyHoursId}
          name="weeklyHours"
          type="number"
          className={NO_SPIN_BUTTON_CLASS}
          step="0.01"
          min="0.01"
          max="168"
          defaultValue={workingSchedule?.weeklyHours}
          required
          {...testId(testIds.workingSchedules.weeklyHours)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={descriptionId}>{i18n.core.label.description}</FieldLabel>
        <Input
          id={descriptionId}
          name="description"
          defaultValue={workingSchedule?.description ?? undefined}
          {...testId(testIds.workingSchedules.description)}
        />
      </Field>
    </div>
  );
};
