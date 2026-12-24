import { createContext, useContext } from "react";
import type { Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";

export const OnboardingContext =
  createContext<Option<Api["Onboarding"]["Client"]["GetOnboardingResponse"]>>(undefined);

export const useOnboarding = () => useContext(OnboardingContext);
