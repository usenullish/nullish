import { Building, Plus } from "lucide-react";
import { Link } from "react-router";
import { useOptionalOrganizations } from "~/context/contexts/organizations.context";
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
} from "~/ui/components/sidebar";
import { OrganizationPath, UnscopedPath } from "~/navigation";
import { Logo, LogoText } from "~/components/core/logo";
import { UserMenu } from "./user-menu";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const HomeSidebar = () => {
  const { i18n } = useI18n();
  const organizations = useOptionalOrganizations();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link to={UnscopedPath.create().toOrganizations()} />}
            >
              <span className="relative flex h-8 w-full items-center">
                <LogoText className="h-4! w-auto! transition-opacity duration-200 ease-linear group-data-[collapsible=icon]:opacity-0" />
                <Logo
                  decorative
                  className="absolute left-1.5 size-5! opacity-0 transition-opacity duration-200 ease-linear group-data-[collapsible=icon]:opacity-100"
                />
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{i18n.navigation.organizations}</SidebarGroupLabel>
          <SidebarMenu>
            {(organizations ?? []).map(({ id, name }) => (
              <SidebarMenuItem key={id}>
                <SidebarMenuButton
                  tooltip={name}
                  render={
                    <Link
                      to={OrganizationPath.create({
                        organizationId: id,
                      }).to()}
                    />
                  }
                  {...testId(testIds.home.organization)}
                >
                  <Building />
                  <span>{name}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}

            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip={i18n.organizations.action.create}
                render={<Link to="/orgs/new" />}
              >
                <Plus />
                <span>{i18n.organizations.action.create}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <UserMenu />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
};
