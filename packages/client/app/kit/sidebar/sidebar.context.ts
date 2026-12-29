import { createContext, useContext } from "react";
import { assertNonNullish, type Option } from "@usenullish/nullish-common";
import type { SidebarStateProviderState } from "~/kit/sidebar/sidebar-state-provider";

export const NonNullishSidebarStateContext =
  createContext<Option<SidebarStateProviderState>>(undefined);

export const useSidebarState = () => {
  const context = useContext(NonNullishSidebarStateContext);
  assertNonNullish(context, "useSidebarState must be used within a SidebarStateProvider");
  return context;
};
