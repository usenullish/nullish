import { useId, useState } from "react";
import { isNullish, nonNullish, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { WorkingTime } from "@usenullish/nullish-schema/db";
import { Field, FieldDescription, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { useFormatWeeklyHours, useWorkingScheduleLabel } from "~/kit/data/working-schedules.hooks";
import { InputDate } from "~/components/core/input-date";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const DEFAULT_ACTIVITY_RATE = 100;

type Position = Api["Positions"]["Client"]["Position"];

export const PositionDatesFields = ({
  position,
  onStartOnChange,
  endOnDisabled = false,
}: {
  position?: Pick<Position, "startOn" | "endOn">;
  onStartOnChange?: (startOn: string) => void;
  endOnDisabled?: boolean;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  const fieldId = (name: string) => `${id}-${name}`;

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor={fieldId("startOn")}>
          {i18n.positions.label.start_on} <span aria-hidden="true">*</span>
        </FieldLabel>
        <InputDate
          id={fieldId("startOn")}
          name="startOn"
          defaultValue={isNullish(position) ? undefined : toLocalDateString(position.startOn)}
          onChange={({ target: { value } }) => onStartOnChange?.(value)}
          autoFocus
          required
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={fieldId("endOn")}>{i18n.positions.label.end_on}</FieldLabel>
        <Input
          id={fieldId("endOn")}
          name="endOn"
          type="date"
          defaultValue={isNullish(position?.endOn) ? undefined : toLocalDateString(position.endOn)}
          disabled={endOnDisabled}
        />
      </Field>
    </div>
  );
};

export const PositionFields = ({
  position,
  workingSchedules,
}: {
  position?: Pick<Position, "workingTime" | "workingScheduleId" | "activityRate">;
  workingSchedules: Api["WorkingSchedules"]["Client"]["WorkingSchedule"][];
}) => {
  const { i18n } = useI18n();
  const workingScheduleLabel = useWorkingScheduleLabel();
  const formatWeeklyHours = useFormatWeeklyHours();
  const id = useId();

  const fieldId = (name: string) => `${id}-${name}`;

  const [workingTime, setWorkingTime] = useState<WorkingTime>(
    position?.workingTime ?? WorkingTime.STEADY,
  );

  const [workingScheduleId, setWorkingScheduleId] = useState(
    position?.workingScheduleId ?? workingSchedules[0]?.id,
  );

  const [activityRate, setActivityRate] = useState(
    isNullish(position) ? `${DEFAULT_ACTIVITY_RATE}` : `${position.activityRate ?? ""}`,
  );

  const workingScheduleItems = workingSchedules.map((workingSchedule) => ({
    value: workingSchedule.id,
    label: workingScheduleLabel(workingSchedule),
  }));

  const scheduleWeeklyHours = workingSchedules.find(
    ({ id }) => id === workingScheduleId,
  )?.weeklyHours;

  const workingTimes = Object.values(WorkingTime).map((value) => ({
    value,
    label: i18n.employments.working_time[value],
  }));

  return (
    <>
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
          <SelectTrigger
            id={fieldId("workingTime")}
            className="w-full"
            {...testId(testIds.positions.workingTime)}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {workingTimes.map(({ value, label }) => (
              <SelectItem
                key={value}
                value={value}
                {...testId(`${testIds.positions.workingTime}-${value}`)}
              >
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      {(workingTime !== WorkingTime.STEADY || workingSchedules.length < 2) && (
        <input type="hidden" name="workingScheduleId" value={workingScheduleId ?? ""} />
      )}

      {workingTime === WorkingTime.STEADY && (
        <>
          {workingSchedules.length > 1 && (
            <Field>
              <FieldLabel htmlFor={fieldId("workingScheduleId")}>
                {i18n.employments.label.working_schedule} <span aria-hidden="true">*</span>
              </FieldLabel>
              <Select
                items={workingScheduleItems}
                name="workingScheduleId"
                value={workingScheduleId}
                onValueChange={(value) => setWorkingScheduleId(value ?? undefined)}
                required
              >
                <SelectTrigger id={fieldId("workingScheduleId")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {workingScheduleItems.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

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
                value={activityRate}
                onChange={({ target: { value } }) => setActivityRate(value)}
                required
                {...testId(testIds.positions.activityRate)}
              />
              {nonNullish(scheduleWeeklyHours) && activityRate !== "" && (
                <FieldDescription className="tabular-nums">
                  {replacePlaceholders(i18n.employments.text.weekly_hours, {
                    "{hours}": formatWeeklyHours(
                      (scheduleWeeklyHours * Number(activityRate)) / 100,
                    ),
                  })}
                </FieldDescription>
              )}
            </Field>
          </div>
        </>
      )}
    </>
  );
};
