import { useRef, useState } from "react";
import { cn } from "cn";
import { nonNullish } from "@usenullish/nullish-common";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/ui/components/tooltip";

export const TruncatedText = ({ text, className }: { text: string; className?: string }) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  const isTruncated = (): boolean =>
    nonNullish(ref.current) && ref.current.scrollWidth > ref.current.clientWidth;

  return (
    <Tooltip open={open} onOpenChange={(open) => setOpen(open && isTruncated())}>
      <TooltipTrigger ref={ref} render={<span className={cn("block truncate", className)} />}>
        {text}
      </TooltipTrigger>
      <TooltipContent className="wrap-anywhere">{text}</TooltipContent>
    </Tooltip>
  );
};
