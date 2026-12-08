import { useId } from "react";
import { Switch } from "~/ui/components/switch";
import { FieldLabel } from "~/ui/components/field";
import { useI18n } from "~/kit/i18n/i18n.context";

export const CreateMore = ({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  return (
    <div className="flex items-center justify-end gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <FieldLabel htmlFor={id} className="font-normal">
        {i18n.core.label.create_more}
      </FieldLabel>
    </div>
  );
};
