import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { WageTypesService } from "~/lib/services/wage-types.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

export const DeleteWageType = ({
  wageType,
  name,
  open,
  onOpenChange,
}: {
  wageType: Api["WageTypeSummaries"]["Client"]["WageTypeSummary"]["wageType"];
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => WageTypesService.create().delete({ wageTypeId: wageType.id })}
      texts={{
        title: replacePlaceholders(i18n.wage_types.text.delete_title, { "{name}": name }),
        description: i18n.wage_types.text.delete_description,
        success: i18n.wage_types.toast.delete_success,
        error: i18n.wage_types.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
