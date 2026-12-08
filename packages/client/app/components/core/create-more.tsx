import { useEffect, useId, useState } from "react";
import { nonNullish, type Option } from "@usenullish/nullish-common";
import { DrawnCheck } from "~/components/notifications/drawn-check";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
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

const CREATED_DURATION_MS = 4000;
const FADE_DURATION_MS = 300;

export const CreateMoreTitle = ({ title, created }: { title: string; created: Option<string> }) => {
  const { i18n } = useI18n();

  const [showCreated, setShowCreated] = useState(nonNullish(created));
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!showCreated) {
      return;
    }

    const timeout = leaving
      ? setTimeout(() => setShowCreated(false), FADE_DURATION_MS)
      : setTimeout(() => setLeaving(true), CREATED_DURATION_MS);

    return () => clearTimeout(timeout);
  }, [showCreated, leaving]);

  if (showCreated && nonNullish(created)) {
    return (
      <h1
        className={`flex items-center gap-1.5 text-xs font-medium text-success ${
          leaving ? "animate-out duration-300 fade-out fill-mode-forwards" : ""
        }`}
      >
        <span className="size-3.5">
          <DrawnCheck />
        </span>
        {replacePlaceholders(i18n.core.text.created, { "{name}": created })}
      </h1>
    );
  }

  return (
    <h1
      className={
        nonNullish(created)
          ? "text-xs font-medium animate-in duration-300 fade-in"
          : "text-xs font-medium"
      }
    >
      {title}
    </h1>
  );
};
