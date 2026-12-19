import { useState } from "react";
import { useSearchParams } from "react-router";
import { isNullish, type Nullable } from "@usenullish/nullish-common";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { SALARY_DECLARATION_YEAR_KEY } from "~/context/constants/salary-declaration.constants";
import { useI18n } from "~/kit/i18n/i18n.context";

export const SalaryDeclarationYear = ({ year }: { year: number }) => {
  const { i18n } = useI18n();
  const [, setSearchParams] = useSearchParams();

  const [currentYear] = useState(() => new Date().getFullYear());

  const recentYears = [0, -1, -2, -3, -4].map((offset) => currentYear + offset);

  const years = [...new Set([...recentYears, year])]
    .toSorted((a, b) => b - a)
    .map((value) => ({ value: `${value}`, label: `${value}` }));

  return (
    <Select
      items={years}
      value={`${year}`}
      onValueChange={(value: Nullable<string>) =>
        setSearchParams(
          (previous) => {
            const params = new URLSearchParams(previous);
            params.delete("offset");

            if (isNullish(value)) {
              params.delete(SALARY_DECLARATION_YEAR_KEY);
            } else {
              params.set(SALARY_DECLARATION_YEAR_KEY, value);
            }

            return params;
          },
          { preventScrollReset: true },
        )
      }
    >
      <SelectTrigger aria-label={i18n.salary_declaration.label.year}>
        <span className="text-muted-foreground">{i18n.salary_declaration.label.year}:</span>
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
  );
};
