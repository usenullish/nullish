import { useEffect, useRef } from "react";
import { useLocation } from "react-router";

export const useScrollTopOnSearch = () => {
  const ref = useRef<HTMLDivElement>(null);
  const { search } = useLocation();

  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [search]);

  return ref;
};
