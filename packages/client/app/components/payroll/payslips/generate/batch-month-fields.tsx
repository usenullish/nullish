import { useId, useState } from "react";
import { Field, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useLocale } from "~/kit/locale/locale.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import type { Api } from "@usenullish/nullish-schema/server";
import { isNullish, nonNullish, type Nullable } from "@usenullish/nullish-common";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const BatchMonthFields = ({
  batch,
  defaultYear,
  onYearChange,
}: {
  batch?: Api["Batches"]["Client"]["Batch"];
  defaultYear?: Nullable<string>;
  onYearChange?: (year: Nullable<string>) => void;
}) => {
  const { i18n } = useI18n();
  const locale = useLocale();
  const monthId = useId();
  const yearId = useId();

  const [today] = useState(() => new Date());

  const formatMonth = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });

  const months = Array.from({ length: 12 }, (_, index) => ({
    value: `${index + 1}`,
    label: formatMonth.format(new Date(Date.UTC(2000, index, 1))),
  }));

  const years = (
    isNullish(batch)
      ? [-1, 0, 1].map((offset) => today.getFullYear() + offset)
      : [batch.startOn.getUTCFullYear()]
  ).map((year) => ({ value: `${year}`, label: `${year}` }));

  const month = `${isNullish(batch) ? today.getMonth() + 1 : batch.startOn.getUTCMonth() + 1}`;
  const year = `${isNullish(batch) ? (defaultYear ?? today.getFullYear()) : batch.startOn.getUTCFullYear()}`;

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor={monthId}>{i18n.payslips.label.month}</FieldLabel>
        <Select
          items={months}
          name="month"
          defaultValue={month}
          disabled={nonNullish(batch)}
          required
        >
          <SelectTrigger id={monthId} className="w-full" {...testId(testIds.batches.month)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {months.map(({ value, label }) => (
              <SelectItem
                key={value}
                value={value}
                {...testId(`${testIds.batches.month}-${value}`)}
              >
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor={yearId}>{i18n.payslips.label.year}</FieldLabel>
        <Select
          items={years}
          name="year"
          defaultValue={year}
          onValueChange={onYearChange}
          disabled={nonNullish(batch)}
          required
        >
          <SelectTrigger id={yearId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
};
