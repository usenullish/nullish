import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { WagesService } from "~/lib/services/employments+wages.services";
import { useI18n } from "~/kit/i18n/i18n.context";

export const DeleteWage = ({
  wage: { id },
  open,
  onOpenChange,
}: {
  wage: Pick<Api["Wages"]["Client"]["Wage"], "id">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => WagesService.create().delete({ id })}
      texts={{
        title: i18n.wages.text.delete_title,
        description: i18n.wages.text.delete_description,
        success: i18n.wages.toast.delete_success,
        error: i18n.wages.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
