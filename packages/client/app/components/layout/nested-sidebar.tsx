import { Link } from "react-router";
import type { Option } from "@usenullish/nullish-common";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "~/ui/components/sidebar";
import {
  ASSISTANT_NAVIGATION_GROUP,
  type NavigationGroup,
  type NavigationItem,
} from "~/navigation";
import { OrganizationAvatarSwitcher, OrganizationNameLink } from "./organization-switcher";
import { UserAvatarMenu, UserFooter } from "./user-menu";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type ToPath = (path: NavigationItem["path"]) => string;

const ACTIVE_ICON_CLASS =
  "data-active:bg-primary/20! data-active:hover:bg-primary/25! dark:data-active:bg-primary/35! dark:data-active:hover:bg-primary/45!" as const;

const ACTIVE_LINK_CLASS =
  "data-active:bg-transparent data-active:text-primary! dark:data-active:text-primary-soft!" as const;

export const NestedSidebar = ({
  navigation,
  activeGroup,
  activePath,
  toPath,
}: {
  navigation: NavigationGroup[];
  activeGroup: Option<NavigationGroup>;
  activePath: Option<NavigationItem["path"]>;
  toPath: ToPath;
}) => {
  const { state } = useSidebar();

  const mainGroups = navigation.filter(({ collapsible }) => collapsible !== true);
  const panelGroups =
    activeGroup?.collapsible === true
      ? [activeGroup]
      : mainGroups.filter((group) => group !== ASSISTANT_NAVIGATION_GROUP);

  return (
    <Sidebar collapsible="icon">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex w-(--sidebar-width-icon) shrink-0 flex-col">
          <SidebarHeader>
            <OrganizationAvatarSwitcher />
          </SidebarHeader>

          <SidebarContent className="group-data-[collapsible=icon]:overflow-auto">
            <SidebarGroup>
              <GroupIcons groups={mainGroups} activeGroup={activeGroup} toPath={toPath} />
            </SidebarGroup>

            <SidebarGroup className="mt-auto">
              <GroupIcons
                groups={navigation.filter(({ collapsible }) => collapsible === true)}
                activeGroup={activeGroup}
                toPath={toPath}
              />
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter>
            <UserAvatarMenu />
          </SidebarFooter>
        </div>

        {state === "expanded" && (
          <div className="flex w-[calc(var(--sidebar-width)-var(--sidebar-width-icon))] shrink-0 flex-col border-l">
            <SidebarHeader className="h-12 justify-center border-b py-0">
              <OrganizationNameLink />
            </SidebarHeader>

            <SidebarContent>
              {panelGroups.map((group) => (
                <GroupPanel
                  key={group.label}
                  group={group}
                  activePath={activePath}
                  toPath={toPath}
                />
              ))}
            </SidebarContent>

            <SidebarFooter>
              <UserFooter />
            </SidebarFooter>
          </div>
        )}
      </div>

      <SidebarRail />
    </Sidebar>
  );
};

const GroupIcons = ({
  groups,
  activeGroup,
  toPath,
}: {
  groups: NavigationGroup[];
  activeGroup: Option<NavigationGroup>;
  toPath: ToPath;
}) => {
  const { state } = useSidebar();

  return (
    <SidebarMenu>
      {groups.map((group) => (
        <SidebarMenuItem key={group.label}>
          {state === "collapsed" ? (
            <GroupDropdown group={group} isActive={group === activeGroup} toPath={toPath} />
          ) : (
            <GroupLink group={group} isActive={group === activeGroup} toPath={toPath} />
          )}
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
};

const GroupLink = ({
  group: { label, icon: Icon, items },
  isActive,
  toPath,
}: {
  group: NavigationGroup;
  isActive: boolean;
  toPath: ToPath;
}) => {
  const { i18n } = useI18n();

  return (
    <SidebarMenuButton
      tooltip={{ children: i18n.navigation[label], hidden: false }}
      isActive={isActive}
      className={ACTIVE_ICON_CLASS}
      render={<Link to={toPath(items[0]?.path ?? "")} />}
      {...testId(`${testIds.navigation.organization}-${label}`)}
    >
      {Icon !== undefined && <Icon />}
      <span className="sr-only">{i18n.navigation[label]}</span>
    </SidebarMenuButton>
  );
};

const GroupDropdown = ({
  group: { label, icon: Icon, items },
  isActive,
  toPath,
}: {
  group: NavigationGroup;
  isActive: boolean;
  toPath: ToPath;
}) => {
  const { i18n } = useI18n();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <SidebarMenuButton
            tooltip={i18n.navigation[label]}
            isActive={isActive}
            className={ACTIVE_ICON_CLASS}
          />
        }
      >
        {Icon !== undefined && <Icon />}
        <span className="sr-only">{i18n.navigation[label]}</span>
      </DropdownMenuTrigger>

      <DropdownMenuContent className="min-w-56" side="right" align="start">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{i18n.navigation[label]}</DropdownMenuLabel>

          {items.map(({ title, path, icon: ItemIcon }) => (
            <DropdownMenuItem key={path} render={<Link to={toPath(path)} />}>
              {ItemIcon !== undefined && <ItemIcon />}
              {i18n.navigation[title]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const GroupPanel = ({
  group: { label, items },
  activePath,
  toPath,
}: {
  group: NavigationGroup;
  activePath: Option<NavigationItem["path"]>;
  toPath: ToPath;
}) => {
  const { i18n } = useI18n();

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{i18n.navigation[label]}</SidebarGroupLabel>

      <SidebarMenu>
        {items.map(({ title, path, icon: Icon }) => (
          <SidebarMenuItem key={path}>
            <SidebarMenuButton
              isActive={activePath === path}
              className={ACTIVE_LINK_CLASS}
              render={<Link to={toPath(path)} />}
            >
              {Icon !== undefined && <Icon />}
              <span>{i18n.navigation[title]}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
};
