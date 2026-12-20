import { useId } from "react";
import {
  convertUlpsToString,
  isNullish,
  type Nullable,
  nonNullish,
  type Option,
  toLocalDateString,
} from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import {
  ContributionPayer,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useCurrencyDecimals } from "~/kit/data/currencies.hooks";
import { amountStep } from "~/kit/utils/amount.utils";
import { useI18n } from "~/kit/i18n/i18n.context";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type ContributionRate =
  Api["OrganizationContributionRates"]["Client"]["OrganizationContributionRate"];

const toAmountInput = ({
  amount,
  decimals,
}: {
  amount: Option<Nullable<bigint>>;
  decimals: Option<number>;
}): string | undefined =>
  isNullish(amount) || isNullish(decimals)
    ? undefined
    : convertUlpsToString({ ulps: amount, decimals });

export const ContributionRateFields = ({
  rate,
  showMain = true,
  showMore = true,
}: {
  rate?: ContributionRate;
  showMain?: boolean;
  showMore?: boolean;
}) => {
  const { i18n } = useI18n();
  const accountingSettings = useAccountingSettings();
  const currencyDecimals = useCurrencyDecimals();

  const contributionId = useId();
  const payerId = useId();
  const rateId = useId();
  const startOnId = useId();
  const endOnId = useId();
  const codeId = useId();
  const legalSexId = useId();
  const annualMinSalaryId = useId();
  const annualMaxSalaryId = useId();

  const decimals = currencyDecimals(accountingSettings?.baseCurrency);

  const contributions = Object.values(OrganizationContribution).map((value) => ({
    value,
    label: i18n.lexicon.payroll.contributions[value],
  }));

  const payers = Object.values(ContributionPayer).map((value) => ({
    value,
    label: i18n.contributions.payer[value],
  }));

  const legalSexes: { value: Nullable<LegalSex>; label: string }[] = [
    { value: null, label: i18n.contributions.label.everyone },
    ...Object.values(LegalSex).map((value) => ({
      value,
      label: i18n.contributions.legal_sex[value],
    })),
  ];

  return (
    <>
      {nonNullish(decimals) && <input type="hidden" name="decimals" value={decimals} />}

      <div hidden={!showMain} className="flex flex-col gap-5">
        <Field>
          <FieldLabel htmlFor={contributionId}>
            {i18n.contributions.label.contribution} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Select
            items={contributions}
            name="contribution"
            defaultValue={rate?.contribution}
            required
          >
            <SelectTrigger
              id={contributionId}
              className="w-full"
              {...testId(testIds.contributionRates.contribution)}
            >
              <SelectValue placeholder={i18n.contributions.label.select_contribution} />
            </SelectTrigger>
            <SelectContent>
              {contributions.map(({ value, label }) => (
                <SelectItem
                  key={value}
                  value={value}
                  {...testId(`${testIds.contributionRates.contribution}-${value}`)}
                >
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={payerId}>
              {i18n.contributions.label.payer} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Select
              items={payers}
              name="payer"
              defaultValue={rate?.payer ?? ContributionPayer.EMPLOYER}
              required
            >
              <SelectTrigger
                id={payerId}
                className="w-full"
                {...testId(testIds.contributionRates.payer)}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {payers.map(({ value, label }) => (
                  <SelectItem
                    key={value}
                    value={value}
                    {...testId(`${testIds.contributionRates.payer}-${value}`)}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor={rateId}>
              {i18n.contributions.label.rate_percent} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Input
              id={rateId}
              name="rate"
              type="number"
              className={NO_SPIN_BUTTON_CLASS}
              step="0.0001"
              min="0"
              defaultValue={rate?.rate}
              required
              {...testId(testIds.contributionRates.rate)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={startOnId}>
              {i18n.core.label.start_date} <span aria-hidden="true">*</span>
            </FieldLabel>
            <Input
              id={startOnId}
              name="startOn"
              type="date"
              defaultValue={isNullish(rate) ? undefined : toLocalDateString(rate.startOn)}
              required
              {...testId(testIds.contributionRates.startOn)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={endOnId}>{i18n.core.label.end_date}</FieldLabel>
            <Input
              id={endOnId}
              name="endOn"
              type="date"
              defaultValue={
                isNullish(rate) || rate.endOn === null ? undefined : toLocalDateString(rate.endOn)
              }
            />
          </Field>
        </div>
      </div>

      <div hidden={!showMore} className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={codeId}>{i18n.core.label.code}</FieldLabel>
            <Input
              id={codeId}
              name="code"
              defaultValue={rate?.code ?? undefined}
              {...testId(testIds.contributionRates.code)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={legalSexId}>{i18n.contributions.label.legal_sex}</FieldLabel>
            <Select items={legalSexes} name="legalSex" defaultValue={rate?.legalSex ?? null}>
              <SelectTrigger id={legalSexId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {legalSexes.map(({ value, label }) => (
                  <SelectItem key={value ?? ""} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={annualMinSalaryId}>
              {i18n.contributions.label.min_salary}
            </FieldLabel>
            <Input
              id={annualMinSalaryId}
              name="annualMinSalary"
              type="number"
              className={NO_SPIN_BUTTON_CLASS}
              step={amountStep(decimals)}
              min="0"
              defaultValue={toAmountInput({ amount: rate?.annualMinSalary, decimals })}
              {...testId(testIds.contributionRates.annualMinSalary)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={annualMaxSalaryId}>
              {i18n.contributions.label.max_salary}
            </FieldLabel>
            <Input
              id={annualMaxSalaryId}
              name="annualMaxSalary"
              type="number"
              className={NO_SPIN_BUTTON_CLASS}
              step={amountStep(decimals)}
              min="0"
              defaultValue={toAmountInput({ amount: rate?.annualMaxSalary, decimals })}
              {...testId(testIds.contributionRates.annualMaxSalary)}
            />
          </Field>
        </div>
      </div>
    </>
  );
};
