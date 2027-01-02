import { Eye, PencilLine } from "lucide-react";
import { type Api, ChatMode } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { PromptInputAction } from "~/ui/components/prompt-input";
import { useI18n } from "~/kit/i18n/i18n.context";

type ChatDomain = Api["Chat"]["Client"]["ChatDomain"];

export const ChatReadOnlyToggle = ({
  domain,
  canWrite,
  mode,
  onModeChange,
}: {
  domain: ChatDomain;
  canWrite: boolean;
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
}) => {
  const { i18n } = useI18n();

  const locked = domain.type === "unscoped" || !canWrite;
  const writable = !locked && mode === ChatMode.READ_WRITE;

  const tooltip =
    domain.type === "unscoped"
      ? i18n.chat.text.read_only_unscoped
      : !canWrite
        ? i18n.chat.text.read_only_reviewer
        : writable
          ? i18n.chat.text.switch_to_read_only
          : i18n.chat.text.switch_to_read_write;

  return (
    <PromptInputAction tooltip={tooltip}>
      <Button
        variant="ghost"
        size="sm"
        disabled={locked}
        focusableWhenDisabled
        className="aria-disabled:opacity-50"
        onClick={() => onModeChange(writable ? ChatMode.READ_ONLY : ChatMode.READ_WRITE)}
      >
        {writable ? <PencilLine aria-hidden="true" /> : <Eye aria-hidden="true" />}
        {writable ? i18n.chat.label.read_write : i18n.chat.label.read_only}
      </Button>
    </PromptInputAction>
  );
};
