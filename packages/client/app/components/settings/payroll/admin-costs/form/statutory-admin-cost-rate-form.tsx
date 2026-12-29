import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { StatutoryAdminCostRateFields } from "~/components/settings/payroll/admin-costs/form/statutory-admin-cost-rate-fields";
import { VersionInput } from "~/components/core/version-input";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const StatutoryAdminCostRateForm = ({
  onAction,
  pending,
  rate,
  texts: { title, submit, submitting },
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  rate?: Api["StatutoryAdminCostRates"]["Client"]["StatutoryAdminCostRate"];
  texts: { title: string; submit: string; submitting: string };
}) => (
  <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
    {rate !== undefined && <VersionInput version={rate.version} />}

    <FieldGroup>
      <h1 className="text-xs font-medium">{title}</h1>

      <StatutoryAdminCostRateFields rate={rate} />

      <Field>
        <Button type="submit" disabled={pending} {...testId(testIds.adminCosts.submit)}>
          {pending ? submitting : submit}
        </Button>
      </Field>
    </FieldGroup>
  </form>
);
