import { useLocation } from "react-router";
import { nonNullish } from "@usenullish/nullish-common";
import { useOrganization } from "~/context/contexts/organization.context";
import { useOnboarding } from "~/context/contexts/onboarding.context";
import { usePendingOnboarding } from "~/components/chat/onboarding.hooks";
import { useActiveConversation } from "~/kit/chat/active-conversation.context";
import {
  ASSISTANT_NAVIGATION_GROUP,
  CHAT_NAVIGATION_ITEM,
  type NavigationGroup,
  type NavigationItem,
  ONBOARDING_NAVIGATION_ITEM,
  OrganizationRootPath,
} from "~/navigation";

export const useAssistantNavigation = (): {
  group: NavigationGroup;
  activePath: NavigationItem["path"];
  toPath: (path: NavigationItem["path"]) => string;
} => {
  const organization = useOrganization();
  const { pathname } = useLocation();
  const { activeConversation } = useActiveConversation();
  const pending = nonNullish(usePendingOnboarding({ onboarding: useOnboarding() }));

  const rootPath = OrganizationRootPath.create({ organizationId: organization.id });
  const chatPath = rootPath.to({ path: CHAT_NAVIGATION_ITEM.path });

  const toChat = (): string =>
    activeConversation?.organizationId === organization.id
      ? rootPath.toConversation({ conversationId: activeConversation.conversationId })
      : pending
        ? chatPath
        : rootPath.to();

  return {
    group: {
      ...ASSISTANT_NAVIGATION_GROUP,
      items: pending ? [ONBOARDING_NAVIGATION_ITEM, CHAT_NAVIGATION_ITEM] : [CHAT_NAVIGATION_ITEM],
    },
    activePath:
      pending && !pathname.startsWith(chatPath)
        ? ONBOARDING_NAVIGATION_ITEM.path
        : CHAT_NAVIGATION_ITEM.path,
    toPath: (path) => (path === CHAT_NAVIGATION_ITEM.path ? toChat() : rootPath.to({ path })),
  };
};
