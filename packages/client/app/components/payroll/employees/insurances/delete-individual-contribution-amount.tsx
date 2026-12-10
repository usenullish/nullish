import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { IndividualContributionAmountsService } from "~/lib/services/employments+individual-contribution-amounts.services";
import { useI18n } from "~/kit/i18n/i18n.context";

export const DeleteIndividualContributionAmount = ({
  amount: { id },
  open,
  onOpenChange,
}: {
  amount: Pick<
    Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"],
    "id"
  >;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => IndividualContributionAmountsService.create().delete({ id })}
      texts={{
        title: i18n.insurances.text.delete_title,
        description: i18n.insurances.text.delete_description,
        success: i18n.insurances.toast.delete_success,
        error: i18n.insurances.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
