import { useId, useState } from "react";
import { isNullish, type Nullable, type Nullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ExemptionWaiverType } from "@usenullish/nullish-schema/db";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import {
  exemptionWaiverEndYears,
  exemptionWaiverStartYears,
} from "~/components/payroll/employees/exemptions/_exemptions";
import { VersionInput } from "~/components/core/version-input";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const toYearOptions = (years: number[]) =>
  years.map((year) => ({ value: `${year}`, label: `${year}` }));

export const ExemptionWaiverForm = ({
  employment,
  waivers,
  employeeAge,
  currentYear,
  waiver,
  onAction,
  pending,
  texts: { title, submit, submitting },
}: {
  employment: Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];
  waivers: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"][];
  employeeAge: Nullish<Api["EmployeeAges"]["Client"]["EmployeeAge"]>;
  currentYear: number;
  waiver?: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"];
  onAction: (payload: FormData) => void;
  pending: boolean;
  texts: { title: string; submit: string; submitting: string };
}) => {
  const { i18n } = useI18n();

  const typeId = useId();
  const startYearId = useId();
  const endYearId = useId();

  const retiresIn = employeeAge?.retiresOn?.getUTCFullYear();

  const othersOf = (otherType: ExemptionWaiverType) =>
    waivers.filter(({ id, type }) => type === otherType && id !== waiver?.id);

  const startYearsOf = (otherType: ExemptionWaiverType): number[] => {
    const firstYear =
      otherType === ExemptionWaiverType.SMALL_SALARY
        ? employment.startOn.getUTCFullYear()
        : retiresIn;

    return isNullish(firstYear)
      ? []
      : exemptionWaiverStartYears({
          firstYear,
          employment,
          others: othersOf(otherType),
          currentYear,
        });
  };

  const types = Object.values(ExemptionWaiverType)
    .filter((value) => value === waiver?.type || startYearsOf(value).length > 0)
    .map((value) => ({ value, label: i18n.exemptions.type[value] }));

  const [type, setType] = useState<ExemptionWaiverType>(
    waiver?.type ?? types.at(0)?.value ?? ExemptionWaiverType.SMALL_SALARY,
  );
  const [startYear, setStartYear] = useState<Nullable<number>>(waiver?.startYear ?? null);
  const [endYear, setEndYear] = useState<Nullable<number>>(waiver?.endYear ?? null);

  const others = othersOf(type);

  const startYears = toYearOptions(startYearsOf(type));

  const endYears = isNullish(startYear)
    ? { years: [], openEnded: true }
    : exemptionWaiverEndYears({ startYear, others, currentYear });

  const endYearOptions = [
    ...(endYears.openEnded ? [{ value: null, label: i18n.exemptions.label.no_end }] : []),
    ...toYearOptions(endYears.years),
  ];

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      {waiver !== undefined && <VersionInput version={waiver.version} />}

      <FieldGroup>
        <h1 className="text-xs font-medium">{title}</h1>

        <Field>
          <FieldLabel htmlFor={typeId}>
            {i18n.core.label.type} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Select
            items={types}
            name="type"
            value={type}
            onValueChange={(value: Nullable<ExemptionWaiverType>) => {
              setType(value ?? type);
              setStartYear(null);
              setEndYear(null);
            }}
            disabled={waiver !== undefined}
            required
          >
            <SelectTrigger id={typeId} className="w-full" {...testId(testIds.exemptions.type)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {types.map(({ value, label }) => (
                <SelectItem
                  key={value}
                  value={value}
                  {...testId(`${testIds.exemptions.type}-${value}`)}
                >
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={startYearId}>
              {i18n.core.label.start} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Select
              items={startYears}
              name="startYear"
              value={isNullish(startYear) ? null : `${startYear}`}
              onValueChange={(value: Nullable<string>) => {
                setStartYear(isNullish(value) ? null : Number(value));
                setEndYear(null);
              }}
              required
            >
              <SelectTrigger
                id={startYearId}
                className="w-full"
                {...testId(testIds.exemptions.startYear)}
              >
                <SelectValue placeholder={i18n.exemptions.label.choose} />
              </SelectTrigger>
              <SelectContent>
                {startYears.map(({ value, label }) => (
                  <SelectItem
                    key={value}
                    value={value}
                    {...testId(`${testIds.exemptions.startYear}-${value}`)}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor={endYearId}>
              {i18n.core.label.end}
              {!endYears.openEnded && <span aria-hidden="true"> *</span>}
            </FieldLabel>
            <Select
              items={endYearOptions}
              name="endYear"
              value={isNullish(endYear) ? null : `${endYear}`}
              onValueChange={(value: Nullable<string>) =>
                setEndYear(isNullish(value) ? null : Number(value))
              }
              disabled={isNullish(startYear)}
              required={!endYears.openEnded}
            >
              <SelectTrigger id={endYearId} className="w-full">
                <SelectValue placeholder={i18n.exemptions.label.choose} />
              </SelectTrigger>
              <SelectContent>
                {endYearOptions.map(({ value, label }) => (
                  <SelectItem key={value ?? ""} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.exemptions.submit)}>
            {pending ? submitting : submit}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
