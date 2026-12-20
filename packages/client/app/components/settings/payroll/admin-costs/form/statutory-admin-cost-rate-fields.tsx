import { useId } from "react";
import { isNullish, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ContributionPayer, StatutoryAdminCostContribution } from "@usenullish/nullish-schema/db";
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
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const StatutoryAdminCostRateFields = ({
  rate,
}: {
  rate?: Api["StatutoryAdminCostRates"]["Client"]["StatutoryAdminCostRate"];
}) => {
  const { i18n } = useI18n();

  const contributionId = useId();
  const payerId = useId();
  const rateId = useId();
  const startOnId = useId();
  const endOnId = useId();

  const contributions = Object.values(StatutoryAdminCostContribution).map((value) => ({
    value,
    label: i18n.lexicon.payroll.contributions[value],
  }));

  const contribution = rate?.contribution ?? StatutoryAdminCostContribution.SOCIAL_SECURITY;
  const singleContribution = contributions.length === 1;

  const payers = [ContributionPayer.EMPLOYEE, ContributionPayer.EMPLOYER].map((value) => ({
    value,
    label: i18n.contributions.payer[value],
  }));

  return (
    <div className="flex flex-col gap-5">
      <Field>
        <FieldLabel htmlFor={contributionId}>
          {i18n.contributions.label.contribution} <span aria-hidden="true">*</span>
        </FieldLabel>
        {singleContribution && <input type="hidden" name="contribution" value={contribution} />}
        <Select
          items={contributions}
          name="contribution"
          defaultValue={contribution}
          disabled={singleContribution}
          required
        >
          <SelectTrigger id={contributionId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {contributions.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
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
            <SelectTrigger id={payerId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {payers.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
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
            {...testId(testIds.adminCosts.rate)}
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
            {...testId(testIds.adminCosts.startOn)}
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
  );
};
