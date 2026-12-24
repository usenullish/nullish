import type { ReactNode } from "react";
import { cn } from "cn";

export const ListPage = ({ children }: { children: ReactNode }) => (
  <div
    className={cn(
      "flex flex-col gap-4 md:min-h-0 md:flex-1",
      "md:*:data-[slot=table-container]:min-h-0 md:*:data-[slot=table-container]:overflow-y-auto",
      "md:**:data-[slot=table-header]:sticky md:**:data-[slot=table-header]:top-0 md:**:data-[slot=table-header]:z-10 md:**:data-[slot=table-header]:bg-background",
      // The borders of a table with collapsed borders do not follow a sticky header
      "md:**:data-[slot=table-header]:after:absolute md:**:data-[slot=table-header]:after:inset-x-0 md:**:data-[slot=table-header]:after:bottom-0 md:**:data-[slot=table-header]:after:border-b dark:md:**:data-[slot=table-header]:after:border-border",
    )}
  >
    {children}
  </div>
);
