import { useState } from "react";
import { isNullish, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { Tabs, TabsList, TabsTrigger } from "~/ui/components/tabs";
import {
  IndividualContributionAmountCodeField,
  IndividualContributionAmountDatesFields,
  IndividualContributionAmountFields,
} from "~/components/payroll/employees/insurances/individual-contribution-amount-fields";
import { VersionInput } from "~/components/core/version-input";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const TAB_CLASS = "h-full flex-none group-data-horizontal/tabs:after:-bottom-px";

export const IndividualContributionAmountForm = ({
  onAction,
  pending,
  amount,
  texts: { title, submit, submitting },
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  amount?: Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];
  texts: { title: string; submit: string; submitting: string };
}) => {
  const { i18n } = useI18n();

  const [moreOptions, setMoreOptions] = useState(false);

  const amountStartOn = isNullish(amount) ? undefined : toLocalDateString(amount.startOn);

  const [startOn, setStartOn] = useState(amountStartOn);

  const newPeriod = !isNullish(startOn) && !isNullish(amountStartOn) && startOn > amountStartOn;

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      {!isNullish(amount) && <VersionInput version={amount.version} />}

      <FieldGroup>
        <h1 className="text-xs font-medium">{title}</h1>

        <Tabs value={moreOptions} onValueChange={(value) => setMoreOptions(value === true)}>
          <TabsList variant="line" className="-ml-1.5 w-full justify-start gap-2 p-0">
            <TabsTrigger value={false} className={TAB_CLASS}>
              {i18n.contributions.label.general}
            </TabsTrigger>
            <TabsTrigger value={true} className={TAB_CLASS}>
              {i18n.contributions.label.more_options}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div hidden={moreOptions} className="flex flex-col gap-5">
          <IndividualContributionAmountFields amount={amount} payerDisabled={newPeriod} />

          <IndividualContributionAmountDatesFields
            amount={amount}
            onStartOnChange={setStartOn}
            endOnDisabled={newPeriod}
          />
        </div>

        <div hidden={!moreOptions}>
          <IndividualContributionAmountCodeField amount={amount} disabled={newPeriod} />
        </div>

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.pensions.submit)}>
            {pending ? submitting : submit}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
