import type { ReactElement, ReactNode } from "react";
import {
  ChevronsUpDown,
  Eye,
  EyeOff,
  KeyRound,
  Languages as LanguagesIcon,
  LogOut,
  UserRound,
} from "lucide-react";
import { Link } from "react-router";
import { useUser } from "~/context/hooks/auth.hooks";
import { useSignOut } from "~/kit/auth/sign-out.hook";
import { Avatar, AvatarFallback, AvatarImage } from "~/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "~/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/ui/components/tooltip";
import { useI18n } from "~/kit/i18n/i18n.context";
import { usePrivacy } from "~/kit/privacy/privacy.context";
import { type Languages, LanguagesSchema } from "~/kit/i18n/lang";

const LANGUAGE_NAMES: Record<Languages, string> = {
  en: "English",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
};

export const UserMenu = () => (
  <UserDropdown trigger={<SidebarMenuButton size="lg" />}>
    <UserAvatar />
    <UserIdentity />
    <ChevronsUpDown className="ml-auto" />
  </UserDropdown>
);

export const UserAvatarMenu = () => {
  const user = useUser();

  return (
    <UserDropdown trigger={<SidebarMenuButton size="lg" className="size-8 p-0" />}>
      <UserAvatar />
      <span className="sr-only">{user?.name ?? ""}</span>
    </UserDropdown>
  );
};

export const UserFooter = () => {
  const signOut = useSignOut();
  const { i18n } = useI18n();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div className="flex h-8 items-center overflow-hidden pr-8 pl-2 text-xs">
          <UserIdentity />
        </div>

        <Tooltip>
          <TooltipTrigger
            render={
              <SidebarMenuAction
                className="right-1.5 text-muted-foreground"
                aria-label={i18n.auth.action.sign_out}
                onClick={signOut}
              />
            }
          >
            <LogOut />
          </TooltipTrigger>
          <TooltipContent>{i18n.auth.action.sign_out}</TooltipContent>
        </Tooltip>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};

const UserAvatar = () => {
  const user = useUser();
  const name = user?.name ?? "";

  return (
    <Avatar className="size-8">
      <AvatarImage src={user?.image ?? undefined} alt={name} />
      <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
    </Avatar>
  );
};

const UserIdentity = () => {
  const user = useUser();

  return (
    <div className="grid flex-1 text-left leading-tight">
      <span className="truncate font-medium">{user?.name ?? ""}</span>
      <span className="truncate text-xs text-muted-foreground">{user?.email ?? ""}</span>
    </div>
  );
};

const UserDropdown = ({ trigger, children }: { trigger: ReactElement; children: ReactNode }) => {
  const signOut = useSignOut();
  const { isMobile } = useSidebar();
  const { i18n, switchLang } = useI18n();
  const { privacy, toggle: togglePrivacy } = usePrivacy();

  const onLanguageChange = async (value: unknown) => {
    const { success, data } = LanguagesSchema.safeParse(value);

    if (success) {
      await switchLang(data);
    }
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={trigger}>{children}</DropdownMenuTrigger>

          <DropdownMenuContent
            className="min-w-56"
            align="end"
            side={isMobile ? "bottom" : "right"}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center gap-2 text-foreground">
                <UserAvatar />
                <UserIdentity />
              </DropdownMenuLabel>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <LanguagesIcon />
                {i18n.core.label.language}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup value={i18n.lang} onValueChange={onLanguageChange}>
                  {LanguagesSchema.options.map((lang) => (
                    <DropdownMenuRadioItem key={lang} value={lang} lang={lang}>
                      {LANGUAGE_NAMES[lang]}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            <DropdownMenuItem onClick={togglePrivacy}>
              {privacy.enabled ? <Eye /> : <EyeOff />}
              {privacy.enabled ? i18n.core.action.show_amounts : i18n.core.action.hide_amounts}
            </DropdownMenuItem>

            <DropdownMenuItem render={<Link to="/user/settings/account" />}>
              <UserRound />
              {i18n.navigation.settings}
            </DropdownMenuItem>

            <DropdownMenuItem render={<Link to="/user/api-keys" />}>
              <KeyRound />
              {i18n.api_keys.text.title}
            </DropdownMenuItem>

            <DropdownMenuItem onClick={signOut}>
              <LogOut />
              {i18n.auth.action.sign_out}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};
