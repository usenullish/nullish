import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { StatutoryAdminCostRatesService } from "~/lib/services/statutory-admin-cost-rates.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

export const DeleteStatutoryAdminCostRate = ({
  rate,
  open,
  onOpenChange,
}: {
  rate: Api["StatutoryAdminCostRates"]["Client"]["StatutoryAdminCostRate"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => StatutoryAdminCostRatesService.create().delete({ rateId: rate.id })}
      texts={{
        title: replacePlaceholders(i18n.admin_costs.text.delete_title, {
          "{name}": i18n.contributions.statutory_contribution[rate.contribution],
        }),
        description: i18n.admin_costs.text.delete_description,
        success: i18n.admin_costs.toast.delete_success,
        error: i18n.admin_costs.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
