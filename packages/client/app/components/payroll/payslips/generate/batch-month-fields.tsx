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

export const BatchMonthFields = () => {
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

  const years = [-1, 0, 1].map((offset) => {
    const year = `${today.getFullYear() + offset}`;
    return { value: year, label: year };
  });

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor={monthId}>{i18n.payslips.label.month}</FieldLabel>
        <Select items={months} name="month" defaultValue={`${today.getMonth() + 1}`} required>
          <SelectTrigger id={monthId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {months.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor={yearId}>{i18n.payslips.label.year}</FieldLabel>
        <Select items={years} name="year" defaultValue={`${today.getFullYear()}`} required>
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
