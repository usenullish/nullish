import { useState } from "react";
import { isNullish, nonNullish, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { WorkingTime } from "@usenullish/nullish-schema/db";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

type Employment = Api["EmployeeSummaries"]["Client"]["Employment"];

export const EmploymentStatus = ({ employments }: { employments: Employment[] }) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();

  const [today] = useState(() => toLocalDateString(new Date()));

  const current = employments.find(
    ({ endOn }) => isNullish(endOn) || toLocalDateString(endOn) >= today,
  );

  if (nonNullish(current)) {
    const { workingTime, activityRate, startOn } = current;

    const workload =
      workingTime === WorkingTime.STEADY
        ? replacePlaceholders(i18n.employees.working_time.steady, {
            "{rate}": `${Number(activityRate)}`,
          })
        : i18n.employees.working_time.unsteady;

    return replacePlaceholders(
      toLocalDateString(startOn) > today
        ? i18n.employees.employment.from
        : i18n.employees.employment.since,
      { "{workload}": workload, "{date}": formatDate(startOn) },
    );
  }

  const [latest] = employments;

  if (nonNullish(latest?.endOn)) {
    return replacePlaceholders(i18n.employees.employment.left, {
      "{date}": formatDate(latest.endOn),
    });
  }

  return null;
};
