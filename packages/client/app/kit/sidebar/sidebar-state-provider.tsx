import { useState } from "react";
import { saveSidebarState, type SidebarState } from "~/kit/sidebar/sidebar.services";
import { NonNullishSidebarStateContext } from "~/kit/sidebar/sidebar.context";

export interface SidebarStateProviderState {
  sidebarState: SidebarState;
  setOpen: (open: boolean) => void;
}

export const SidebarStateProvider = ({
  children,
  initialSidebarState,
}: {
  children: React.ReactNode;
  initialSidebarState: SidebarState;
}) => {
  const [sidebarState, setSidebarState] = useState<SidebarState>(initialSidebarState);

  const value: SidebarStateProviderState = {
    sidebarState,
    setOpen: (open: boolean) => {
      const newSidebarState: SidebarState = { open };

      void saveSidebarState({ sidebarState: newSidebarState });
      setSidebarState(newSidebarState);
    },
  };

  return (
    <NonNullishSidebarStateContext.Provider value={value}>
      {children}
    </NonNullishSidebarStateContext.Provider>
  );
};
