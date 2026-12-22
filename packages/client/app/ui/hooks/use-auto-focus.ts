import { type RefObject, useEffect, useRef } from "react";

const isMobile = (): boolean => {
  const isTouchScreen = window.matchMedia("(any-pointer:coarse)").matches;
  const isMouseScreen = window.matchMedia("(any-pointer:fine)").matches;

  return isTouchScreen && !isMouseScreen;
};

export const useDesktopAutoFocus = <T extends HTMLElement>(): RefObject<T | null> => {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (isMobile()) {
      return;
    }

    ref.current?.focus();
  }, []);

  return ref;
};
