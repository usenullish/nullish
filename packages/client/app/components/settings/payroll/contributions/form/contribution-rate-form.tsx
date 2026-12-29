import { useState } from "react";
import type { Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { Tabs, TabsList, TabsTrigger } from "~/ui/components/tabs";
import {
  ContributionRateFields,
  type StatutoryContributionRate,
} from "~/components/settings/payroll/contributions/form/contribution-rate-fields";
import { VersionInput } from "~/components/core/version-input";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const TAB_CLASS = "h-full flex-none group-data-horizontal/tabs:after:-bottom-px";

export const ContributionRateForm = ({
  onAction,
  pending,
  rate,
  unemploymentInsuranceRate,
  texts: { title, submit, submitting },
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  rate?: Api["OrganizationContributionRates"]["Client"]["OrganizationContributionRate"];
  unemploymentInsuranceRate?: Option<StatutoryContributionRate>;
  texts: { title: string; submit: string; submitting: string };
}) => {
  const { i18n } = useI18n();

  const [moreOptions, setMoreOptions] = useState(false);

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      {rate !== undefined && <VersionInput version={rate.version} />}

      <FieldGroup>
        <h1 className="text-xs font-medium">{title}</h1>

        <Tabs value={moreOptions} onValueChange={(value) => setMoreOptions(value === true)}>
          <TabsList variant="line" className="-ml-1.5 w-full justify-start gap-2 p-0">
            <TabsTrigger value={false} className={TAB_CLASS}>
              {i18n.contributions.label.general}
            </TabsTrigger>
            <TabsTrigger
              value={true}
              className={TAB_CLASS}
              {...testId(testIds.contributionRates.moreOptions)}
            >
              {i18n.contributions.label.more_options}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <ContributionRateFields
          rate={rate}
          unemploymentInsuranceRate={unemploymentInsuranceRate}
          showMain={!moreOptions}
          showMore={moreOptions}
        />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.contributionRates.submit)}>
            {pending ? submitting : submit}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
