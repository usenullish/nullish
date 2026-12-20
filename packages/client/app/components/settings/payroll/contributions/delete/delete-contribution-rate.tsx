import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { OrganizationContributionRatesService } from "~/lib/services/organization-contribution-rates.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const DeleteContributionRate = ({
  rate,
  open,
  onOpenChange,
}: {
  rate: Api["OrganizationContributionRates"]["Client"]["OrganizationContributionRate"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => OrganizationContributionRatesService.create().delete({ rateId: rate.id })}
      texts={{
        title: replacePlaceholders(i18n.contributions.text.delete_title, {
          "{name}": i18n.lexicon.payroll.contributions[rate.contribution],
        }),
        description: i18n.contributions.text.delete_description,
        success: i18n.contributions.toast.delete_success,
        error: i18n.contributions.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
      testId={`${testIds.contributionRates.delete}-confirm`}
    />
  );
};
