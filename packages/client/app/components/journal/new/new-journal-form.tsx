import { ViewTransition } from "react";
import { cn } from "cn";
import { nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { Button } from "~/ui/components/button";
import { CreateMore, CreateMoreTitle } from "~/components/core/create-more";
import { Field, FieldError, FieldGroup } from "~/ui/components/field";
import { JournalFields } from "~/components/journal/form/journal-fields";
import { useJournalDescribed } from "~/components/journal/form/_journal-described.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";
import { useSidebar } from "~/ui/components/sidebar";
import { NetRateTaxMissing } from "~/components/settings/vat/rates/onboarding/net-rate-tax-missing";

export const NewJournalForm = ({
  onAction,
  pending,
  template,
  vatRates,
  vatMethods,
  periods,
  createMore,
  onCreateMoreChange,
  created,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  createMore: boolean;
  onCreateMoreChange: (checked: boolean) => void;
  created: Option<string>;
  template?: Api["JournalSummaries"]["Client"]["JournalSummary"];
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  vatMethods: Api["VatMethods"]["Client"]["VatMethod"][];
  periods: Api["Periods"]["Client"]["Period"][];
}) => {
  const { i18n } = useI18n();
  const { state } = useSidebar();
  const { error, onSubmit } = useJournalDescribed({ onAction });

  return (
    <form
      onSubmit={onSubmit}
      className={cn(
        "mx-auto w-full py-10 transition-[max-width] duration-200 ease-linear",
        state === "collapsed" ? "max-w-6xl" : "max-w-5xl",
      )}
    >
      <NetRateTaxMissing vatRates={vatRates} vatMethods={vatMethods} />

      <FieldGroup>
        <CreateMoreTitle title={i18n.journal.text.new} created={created} />

        <JournalFields
          template={template}
          vatRates={vatRates}
          vatMethods={vatMethods}
          periods={periods}
        />

        {nonNullish(error) && (
          <ViewTransition>
            <FieldError>{error}</FieldError>
          </ViewTransition>
        )}

        <Field className="flex-col-reverse">
          <CreateMore checked={createMore} onCheckedChange={onCreateMoreChange} />

          <Button type="submit" disabled={pending} {...testId(testIds.journal.create)}>
            {pending ? i18n.journal.state.creating : i18n.journal.action.create}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
