import { Link } from "react-router";
import { nonNullish, type Option } from "@usenullish/nullish-common";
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
import type { NavigationGroup, NavigationItem } from "~/navigation";
import { OrganizationAvatarSwitcher, OrganizationNameLink } from "./organization-switcher";
import { UserAvatarMenu, UserFooter } from "./user-menu";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type ToPath = (path: NavigationItem["path"]) => string;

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

  return (
    <Sidebar collapsible="icon">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex w-(--sidebar-width-icon) shrink-0 flex-col">
          <SidebarHeader>
            <OrganizationAvatarSwitcher />
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <GroupIcons
                groups={navigation.filter(({ collapsible }) => collapsible !== true)}
                activeGroup={activeGroup}
                toPath={toPath}
              />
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

            {nonNullish(activeGroup) && (
              <GroupPanel group={activeGroup} activePath={activePath} toPath={toPath} />
            )}

            <SidebarFooter className="mt-auto">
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
        render={<SidebarMenuButton tooltip={i18n.navigation[label]} isActive={isActive} />}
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
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupLabel>{i18n.navigation[label]}</SidebarGroupLabel>

        <SidebarMenu>
          {items.map(({ title, path, icon: Icon }) => (
            <SidebarMenuItem key={path}>
              <SidebarMenuButton isActive={activePath === path} render={<Link to={toPath(path)} />}>
                {Icon !== undefined && <Icon />}
                <span>{i18n.navigation[title]}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  );
};
