import type { ReactElement, ReactNode } from "react";
import { Check, ChevronsUpDown, Plus, Settings } from "lucide-react";
import { Link } from "react-router";
import { useOrganization } from "~/context/contexts/organization.context";
import { useOptionalOrganizations } from "~/context/contexts/organizations.context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "~/ui/components/sidebar";
import { OrganizationPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const OrganizationSwitcher = () => (
  <OrganizationMenu trigger={<SidebarMenuButton size="lg" />}>
    <OrganizationAvatar />
    <OrganizationName />
    <ChevronsUpDown className="ml-auto" />
  </OrganizationMenu>
);

export const OrganizationAvatarSwitcher = () => {
  const { name } = useOrganization();

  return (
    <OrganizationMenu trigger={<SidebarMenuButton size="lg" className="size-8 p-0" />}>
      <OrganizationAvatar />
      <span className="sr-only">{name}</span>
    </OrganizationMenu>
  );
};

export const OrganizationNameLink = () => {
  const { id: organizationId } = useOrganization();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          render={
            <Link
              to={OrganizationPath.create({ organizationId }).toSettings({
                path: "/organization/details",
              })}
            />
          }
        >
          <OrganizationName />
          <Settings className="ml-auto text-muted-foreground" />
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};

const OrganizationAvatar = () => {
  const { name } = useOrganization();

  return (
    <div className="flex aspect-square size-8 items-center justify-center bg-sidebar-primary text-sidebar-primary-foreground">
      {name.charAt(0).toUpperCase()}
    </div>
  );
};

const OrganizationName = () => {
  const { name } = useOrganization();

  return <span className="flex-1 truncate text-left font-medium">{name}</span>;
};

const OrganizationMenu = ({
  trigger,
  children,
}: {
  trigger: ReactElement;
  children: ReactNode;
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const organizations = useOptionalOrganizations();
  const { isMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={trigger}>{children}</DropdownMenuTrigger>

          <DropdownMenuContent
            className="min-w-56"
            align="start"
            side={isMobile ? "bottom" : "right"}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel>{i18n.navigation.organizations}</DropdownMenuLabel>

              {(organizations ?? []).map(({ id, name }) => (
                <DropdownMenuItem
                  key={id}
                  render={
                    <Link
                      to={OrganizationPath.create({
                        organizationId: id,
                      }).to()}
                    />
                  }
                >
                  <span className="flex-1 truncate">{name}</span>
                  {id === organization.id && <Check />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuItem render={<Link to="/orgs/new" />}>
              <Plus />
              {i18n.organizations.action.create}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};
