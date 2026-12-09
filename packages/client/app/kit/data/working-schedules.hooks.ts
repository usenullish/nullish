import { useCallback } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { useFormatNumber } from "~/kit/format/number.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

type WorkingSchedule = Api["WorkingSchedules"]["Client"]["WorkingSchedule"];

export const useFormatWeeklyHours = (): ((
  weeklyHours: WorkingSchedule["weeklyHours"],
) => string) => {
  const { i18n } = useI18n();
  const formatNumber = useFormatNumber();

  return useCallback(
    (weeklyHours) =>
      replacePlaceholders(i18n.working_schedules.text.weekly_hours, {
        "{hours}": formatNumber({ value: weeklyHours, maximumFractionDigits: 2 }),
      }),
    [i18n, formatNumber],
  );
};

export const useWorkingScheduleLabel = (): ((workingSchedule: WorkingSchedule) => string) => {
  const formatWeeklyHours = useFormatWeeklyHours();

  return useCallback(
    ({ description, weeklyHours }) =>
      description === null
        ? formatWeeklyHours(weeklyHours)
        : `${description} (${formatWeeklyHours(weeklyHours)})`,
    [formatWeeklyHours],
  );
};
