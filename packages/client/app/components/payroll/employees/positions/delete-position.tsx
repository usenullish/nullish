import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { PositionsService } from "~/lib/services/employments+positions.services";
import { useI18n } from "~/kit/i18n/i18n.context";

export const DeletePosition = ({
  position: { id },
  open,
  onOpenChange,
}: {
  position: Pick<Api["Positions"]["Client"]["Position"], "id">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => PositionsService.create().delete({ id })}
      texts={{
        title: i18n.positions.text.delete_title,
        description: i18n.positions.text.delete_description,
        success: i18n.positions.toast.delete_success,
        error: i18n.positions.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
