import { INVITATION_ACCEPT_PATH } from "@usenullish/nullish-schema/server";
import {
  Banknote,
  BookOpen,
  Building2,
  Calculator,
  CreditCard,
  DatabaseArrowUp,
  FileCheck,
  FileText,
  IdCard,
  Landmark,
  LayoutTemplate,
  ListChecks,
  type LucideIcon,
  MailPlus,
  Percent,
  Receipt,
  ReceiptText,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  UsersRound,
  Wallet,
} from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import type { I18n } from "~/kit/i18n/i18n";

type OrganizationId = Api["Organizations"]["Client"]["Organization"]["id"];
type ConversationId = Api["Conversations"]["Client"]["Conversation"]["id"];
type EmployeeId = Api["Employees"]["Client"]["Employee"]["id"];

export type RelativePath = "" | `/${string}`;

type NavigationKey = keyof I18n["navigation"];

export interface NavigationItem {
  title: NavigationKey;
  path: RelativePath;
  match?: RelativePath;
  icon?: LucideIcon;
}

export interface NavigationGroup {
  label: NavigationKey;
  labelHidden?: boolean;
  icon?: LucideIcon;
  collapsible?: boolean;
  items: NavigationItem[];
}

// We used this constant to identify and sign-in/up on the index page to potentially
// redirect a user to their organization in case they only have one.
// We do not use the location.pathname because sign-in occurs on root / and /sign-in paths.
export const AUTH_NAVIGATION: {
  signIn: RelativePath;
  signInTwoFactor: RelativePath;
  signUp: RelativePath;
  signUpVerifyEmail: RelativePath;
  forgotPassword: RelativePath;
  forgotPasswordSent: RelativePath;
  resetPassword: RelativePath;
  resetPasswordDone: RelativePath;
} = {
  signIn: "/sign-in",
  signInTwoFactor: "/sign-in/two-factor",
  signUp: "/sign-up",
  signUpVerifyEmail: "/sign-up/verify-email",
  forgotPassword: "/forgot-password",
  forgotPasswordSent: "/forgot-password/sent",
  resetPassword: "/reset-password",
  resetPasswordDone: "/reset-password/done",
};

// Only shown to the admins of the organization.
export const TEAM_NAVIGATION_GROUP: NavigationGroup = {
  label: "team",
  icon: UsersRound,
  collapsible: true,
  items: [
    { title: "members", path: "/team/members", icon: UsersRound },
    { title: "invitations", path: "/team/invitations", icon: MailPlus },
  ],
};

// Only shown to the admins of the organization.
export const SUBSCRIPTION_NAVIGATION_GROUP: NavigationGroup = {
  label: "subscription",
  icon: CreditCard,
  collapsible: true,
  items: [
    {
      title: "subscription",
      path: "/subscription/details",
      match: "/subscription",
      icon: CreditCard,
    },
  ],
};

// Only shown to the admins of the organization.
export const MIGRATIONS_NAVIGATION_GROUP: NavigationGroup = {
  label: "migrations",
  icon: DatabaseArrowUp,
  collapsible: true,
  items: [{ title: "migrations", path: "/migrations", icon: DatabaseArrowUp }],
};

export const ASSISTANT_NAVIGATION_GROUP: NavigationGroup = {
  label: "assistant",
  labelHidden: true,
  icon: Sparkles,
  items: [{ title: "assistant", path: "", match: "/conversations", icon: Sparkles }],
};

export const ONBOARDING_NAVIGATION_ITEM: NavigationItem = {
  title: "get_started",
  path: "",
  icon: ListChecks,
};

export const CHAT_NAVIGATION_ITEM: NavigationItem = {
  title: "chat",
  path: "/conversations",
  icon: Sparkles,
};

export const NAVIGATION: NavigationGroup[] = [
  ASSISTANT_NAVIGATION_GROUP,
  {
    label: "billing",
    icon: ReceiptText,
    items: [
      { title: "clients", path: "/billing/clients", icon: Users },
      { title: "invoices", path: "/billing/invoices", icon: FileText },
    ],
  },
  {
    label: "banking",
    icon: Landmark,
    items: [{ title: "bank_relations", path: "/banking", icon: Landmark }],
  },
  {
    label: "payroll",
    icon: Wallet,
    items: [
      { title: "employees", path: "/payroll/employees", icon: IdCard },
      { title: "insurances", path: "/payroll/insurances", icon: ShieldCheck },
      { title: "payslips", path: "/payroll/payslips", icon: Banknote },
      {
        title: "salary_declaration",
        path: "/payroll/reports/salary-declaration",
        match: "/payroll/reports",
        icon: FileCheck,
      },
    ],
  },
  {
    label: "accounting",
    icon: Calculator,
    items: [
      { title: "journal", path: "/accounting/journal", icon: BookOpen },
      { title: "balance_sheet", path: "/accounting/reports/balance-sheet", icon: Scale },
      {
        title: "income_statement",
        path: "/accounting/reports/income-statement",
        icon: TrendingUp,
      },
      {
        title: "account_ledger",
        path: "/accounting/reports/account-ledger",
        icon: ScrollText,
      },
      {
        title: "vat_declaration",
        path: "/accounting/reports/vat/declaration",
        icon: Receipt,
      },
    ],
  },
  TEAM_NAVIGATION_GROUP,
  {
    label: "settings",
    icon: Settings,
    collapsible: true,
    items: [
      {
        title: "details",
        path: "/settings/organization/details",
        match: "/settings/organization",
        icon: Building2,
      },
      {
        title: "billing",
        path: "/billing/settings/general",
        match: "/billing/settings",
        icon: ReceiptText,
      },
      {
        title: "accounting",
        path: "/accounting/settings/periods",
        match: "/accounting/settings",
        icon: Calculator,
      },
      {
        title: "vat",
        path: "/accounting/vat/settings",
        match: "/accounting/vat",
        icon: Percent,
      },
      {
        title: "payroll",
        path: "/payroll/settings/contributions",
        match: "/payroll/settings",
        icon: Wallet,
      },
      {
        title: "document_templates",
        path: "/settings/document-templates",
        icon: LayoutTemplate,
      },
    ],
  },
  SUBSCRIPTION_NAVIGATION_GROUP,
  MIGRATIONS_NAVIGATION_GROUP,
];

export const ORGANIZATION_TABS: NavigationItem[] = [
  { title: "details", path: "/settings/organization/details" },
  { title: "contacts", path: "/settings/organization/contacts" },
  { title: "export", path: "/settings/organization/export" },
];

export const SUBSCRIPTION_TABS: NavigationItem[] = [
  { title: "details", path: "/subscription/details" },
];

export const BILLING_TABS: NavigationItem[] = [
  { title: "settings", path: "/billing/settings/general" },
];

export const ACCOUNTING_TABS: NavigationItem[] = [
  { title: "periods", path: "/accounting/settings/periods" },
  { title: "accounts", path: "/accounting/settings/accounts" },
  { title: "system_accounts", path: "/accounting/settings/system-accounts" },
];

export const VAT_TABS: NavigationItem[] = [
  { title: "settings", path: "/accounting/vat/settings" },
  { title: "methods", path: "/accounting/vat/methods" },
  { title: "periods", path: "/accounting/vat/periods" },
  { title: "rates", path: "/accounting/vat/rates" },
];

export const PAYROLL_TABS: NavigationItem[] = [
  { title: "contributions", path: "/payroll/settings/contributions" },
  { title: "wage_types", path: "/payroll/settings/wage-types" },
  { title: "working_schedules", path: "/payroll/settings/working-schedules" },
];

export const PAYROLL_REPORTS_TABS: NavigationItem[] = [
  { title: "salary", path: "/payroll/reports/salary-declaration" },
  { title: "insurances", path: "/payroll/reports/insurance-declaration" },
];

export class OrganizationPath {
  readonly #base: string;

  protected constructor({
    organizationId,
    subPath,
  }: {
    organizationId: OrganizationId;
    subPath?: RelativePath;
  }) {
    this.#base = `/orgs/${organizationId}${subPath ?? ""}`;
  }

  static create(args: { organizationId: OrganizationId }): OrganizationPath {
    return new this(args);
  }

  to({ path }: { path: RelativePath } = { path: "" }): string {
    return `${this.#base}${path}`;
  }

  toSettings({ path }: { path: RelativePath } = { path: "" }): string {
    return this.to({ path: `/settings${path}` });
  }
}

export class BillingPath extends OrganizationPath {
  protected constructor({ organizationId }: { organizationId: OrganizationId }) {
    super({ organizationId, subPath: "/billing" });
  }
}

export class BankingPath extends OrganizationPath {
  protected constructor({ organizationId }: { organizationId: OrganizationId }) {
    super({ organizationId, subPath: "/banking" });
  }
}

export class AccountingPath extends OrganizationPath {
  protected constructor({ organizationId }: { organizationId: OrganizationId }) {
    super({ organizationId, subPath: "/accounting" });
  }
}

export class PayrollPath extends OrganizationPath {
  protected constructor({ organizationId }: { organizationId: OrganizationId }) {
    super({ organizationId, subPath: "/payroll" });
  }

  static override create(args: { organizationId: OrganizationId }): PayrollPath {
    return new this(args);
  }

  toEmployee({ employeeId, path = "" }: { employeeId: EmployeeId; path?: RelativePath }): string {
    return this.to({ path: `/employees/${employeeId}${path}` });
  }
}

export class OrganizationRootPath extends OrganizationPath {
  static override create(args: { organizationId: OrganizationId }): OrganizationRootPath {
    return new this(args);
  }

  toConversation({ conversationId }: { conversationId: ConversationId }): string {
    return this.to({ path: `/conversations/${conversationId}` });
  }

  toAssistant({ conversationId }: { conversationId: Option<ConversationId> }): string {
    if (isNullish(conversationId)) {
      return this.to();
    }

    return this.toConversation({ conversationId });
  }

  findActiveItem({ pathname }: Pick<URL, "pathname">): Option<NavigationItem> {
    const relative = pathname.replace(this.to(), "");

    const [active] = NAVIGATION.flatMap(({ items }) => items)
      .filter(({ path, match }) =>
        isEmptyString(path)
          ? isEmptyString(relative) ||
            relative === "/" ||
            (nonNullish(match) && relative.startsWith(match))
          : relative.startsWith(match ?? path),
      )
      .toSorted((a, b) => (b.match ?? b.path).length - (a.match ?? a.path).length);

    return active;
  }

  findActiveGroup(args: Pick<URL, "pathname">): Option<NavigationGroup> {
    const active = this.findActiveItem(args);

    return NAVIGATION.find(({ items }) => items.some((item) => item === active));
  }
}

export class UnscopedPath {
  static create(): UnscopedPath {
    return new this();
  }

  to({ path }: { path: RelativePath } = { path: "/" }): string {
    return path;
  }

  toConversation({ conversationId }: { conversationId: ConversationId }): string {
    return this.to({ path: `/conversations/${conversationId}` });
  }

  toOrganizations(): string {
    return this.to({ path: "/orgs" });
  }
}

export class InvitationPath {
  readonly #token: string;

  private constructor({ token }: { token: string }) {
    this.#token = token;
  }

  static create(args: { token: string }): InvitationPath {
    return new this(args);
  }

  toAccept(): string {
    return `${INVITATION_ACCEPT_PATH}#${this.#token}`;
  }
}
