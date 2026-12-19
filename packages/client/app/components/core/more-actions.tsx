import type { ReactNode } from "react";
import { MoreVertical } from "lucide-react";
import { Button } from "~/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/ui/components/tooltip";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import type { TestId } from "~/kit/tests/test-id";

export const MoreActions = ({
  children,
  testId: tid,
}: {
  children: ReactNode;
  testId?: TestId;
}) => {
  const { i18n } = useI18n();

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="icon" aria-label={i18n.core.action.more_actions} />
              }
            />
          }
          {...testId(tid)}
        >
          <MoreVertical />
        </TooltipTrigger>
        <TooltipContent>{i18n.core.action.more_actions}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="min-w-44">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
