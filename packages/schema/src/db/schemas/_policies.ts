import {
  ExtraConfigColumn,
  type PgColumnBaseConfig,
  type AnyPgTable,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import * as pg from "drizzle-orm/pg-core";
import { type ColumnType, sql } from "drizzle-orm";
import { authenticatedUser } from "./_roles";

const callerCanWritePolicies = ({
  tableName,
}: {
  tableName: string;
}) => {
  return [
    pg.pgPolicy(`${tableName}_caller_insert_policy`, {
      as: "restrictive",
      for: "insert",
      to: [authenticatedUser],
      withCheck: callerCanWrite,
    }),
    pg.pgPolicy(`${tableName}_caller_update_policy`, {
      as: "restrictive",
      for: "update",
      to: [authenticatedUser],
      // Whether the caller is allowed to is asserted in withCheck,
      // because Postgres throws an error there. In using, it would update nothing, without an error.
      using: sql`true`,
      withCheck: callerCanWrite,
    }),
    pg.pgPolicy(`${tableName}_caller_delete_policy`, {
      as: "restrictive",
      for: "delete",
      to: [authenticatedUser],
      using: callerCanWrite,
    }),
  ];
};

const commonOrganizationPolicies = ({
  organizationId,
  tableName,
}: {
  organizationId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  tableName: string;
}) => [
  pg.pgPolicy(`${tableName}_select_policy`, {
    for: "select",
    to: [authenticatedUser],
    using: userBelongsToOrg({ organizationId }),
  }),
  pg.pgPolicy(`${tableName}_update_policy`, {
    for: "update",
    to: [authenticatedUser],
    using: userIsOrgEditor({ organizationId }),
  }),
  pg.pgPolicy(`${tableName}_delete_policy`, {
    for: "delete",
    to: [authenticatedUser],
    using: userIsOrgEditor({ organizationId }),
  }),
];

export const coreOrganizationPolicies = ({
  organizationId,
  deletedAt,
  tableName,
}: {
  organizationId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  deletedAt: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  tableName: string;
}) => {
  // userIsOrgAdmin cannot be used here: it reads core.organizations, and a policy of a table
  // that reads the same table makes Postgres fail with an infinite recursion.
  const isAdmin = sql`${organizationId} IN (
    SELECT organization_id FROM core.memberships
    WHERE user_id = auth.current_user_id() AND role = 'admin'
  )`;

  return [
    pg.pgPolicy(`${tableName}_select_policy`, {
      for: "select",
      to: [authenticatedUser],
      using: userBelongsToOrg({ organizationId }),
    }),
    pg.pgPolicy(`${tableName}_update_policy`, {
      for: "update",
      to: [authenticatedUser],
      using: sql`core.organization_is_not_deleted(${deletedAt}) AND ${isAdmin}`,
      withCheck: sql`${isAdmin} AND ${callerCanWrite}`,
    }),
    // Any registered user can create organizations
    pg.pgPolicy(`${tableName}_insert_policy`, {
      for: "insert",
      to: [authenticatedUser],
      withCheck: sql`auth.current_user_id() IS NOT NULL AND ${callerCanWrite}`,
    }),
    // Delete is scheduled through updating deleted_at field
  ];
};

export const organizationPolicies = ({
  organizationId,
  tableName,
}: {
  organizationId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  tableName: string;
}) => [
  ...commonOrganizationPolicies({ organizationId, tableName }),
  ...callerCanWritePolicies({ tableName }),
  pg.pgPolicy(`${tableName}_insert_policy`, {
    for: "insert",
    to: [authenticatedUser],
    withCheck: userIsOrgEditor({ organizationId }),
  }),
  pg.pgPolicy(`${tableName}_subscription_policy`, {
    as: "restrictive",
    for: "all",
    to: [authenticatedUser],
    using: orgSubscriptionIsValid({ organizationId }),
    withCheck: orgSubscriptionIsValid({ organizationId }),
  }),
];

export const organizationReadonlyPolicies = ({
  organizationId,
  tableName,
}: {
  organizationId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  tableName: string;
}) => [
  pg.pgPolicy(`${tableName}_select_policy`, {
    for: "select",
    to: [authenticatedUser],
    using: userBelongsToOrg({ organizationId }),
  }),
];

export const membershipPolicies = ({
  userId,
  organizationId,
}: {
  userId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  organizationId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
}) => [
  pg.pgPolicy(`memberships_select_policy`, {
    for: "select",
    to: [authenticatedUser],
    using: sql`${userId} = auth.current_user_id()`,
  }),
  pg.pgPolicy(`memberships_insert_policy`, {
    for: "insert",
    to: [authenticatedUser],
    withCheck: sql`${userIsOrgAdmin({ organizationId })} AND ${callerIsUser}`,
  }),
  pg.pgPolicy(`memberships_update_policy`, {
    for: "update",
    to: [authenticatedUser],
    using: sql`${userIsOrgAdmin({ organizationId })} AND ${callerIsUser}`,
  }),
  pg.pgPolicy(`memberships_delete_policy`, {
    for: "delete",
    to: [authenticatedUser],
    using: sql`${userIsOrgAdmin({ organizationId })} AND ${callerIsUser}`,
  }),
  pg.pgPolicy(`memberships_subscription_insert_policy`, {
    as: "restrictive",
    for: "insert",
    to: [authenticatedUser],
    withCheck: orgSubscriptionIsValid({ organizationId }),
  }),
  pg.pgPolicy(`memberships_subscription_update_policy`, {
    as: "restrictive",
    for: "update",
    to: [authenticatedUser],
    using: orgSubscriptionIsValid({ organizationId }),
    withCheck: orgSubscriptionIsValid({ organizationId }),
  }),
  pg.pgPolicy(`memberships_subscription_delete_policy`, {
    as: "restrictive",
    for: "delete",
    to: [authenticatedUser],
    using: orgSubscriptionIsValid({ organizationId }),
  }),
];

export const invitationPolicies = ({
  organizationId,
}: {
  organizationId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
}) => [
  pg.pgPolicy(`invitations_select_policy`, {
    for: "select",
    to: [authenticatedUser],
    using: userIsOrgAdmin({ organizationId }),
  }),
  pg.pgPolicy(`invitations_insert_policy`, {
    for: "insert",
    to: [authenticatedUser],
    withCheck: sql`${userIsOrgAdmin({ organizationId })} AND ${callerIsUser}`,
  }),
  pg.pgPolicy(`invitations_delete_policy`, {
    for: "delete",
    to: [authenticatedUser],
    using: sql`${userIsOrgAdmin({ organizationId })} AND ${callerIsUser}`,
  }),
  pg.pgPolicy(`invitations_subscription_policy`, {
    as: "restrictive",
    for: "all",
    to: [authenticatedUser],
    using: orgSubscriptionIsValid({ organizationId }),
    withCheck: orgSubscriptionIsValid({ organizationId }),
  }),
];

export const meteringPolicies = ({
  userId,
  tableName,
}: {
  userId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  tableName: string;
}) => [
  pg.pgPolicy(`${tableName}_select_policy`, {
    for: "select",
    to: [authenticatedUser],
    using: sql`${userId} = auth.current_user_id()`,
  }),
];

export const chatConversationPolicies = ({
  userId,
  organizationId,
}: {
  userId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  organizationId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
}) => {
  const ownedInMemberOrg = sql`${userId} = auth.current_user_id() AND (${organizationId} IS NULL OR ${userBelongsToOrg({ organizationId })})`;

  return [
    pg.pgPolicy(`conversations_select_policy`, {
      for: "select",
      to: [authenticatedUser],
      using: ownedInMemberOrg,
    }),
    pg.pgPolicy(`conversations_insert_policy`, {
      for: "insert",
      to: [authenticatedUser],
      withCheck: ownedInMemberOrg,
    }),
    pg.pgPolicy(`conversations_update_policy`, {
      for: "update",
      to: [authenticatedUser],
      using: sql`${userId} = auth.current_user_id()`,
      withCheck: ownedInMemberOrg,
    }),
    pg.pgPolicy(`conversations_delete_policy`, {
      for: "delete",
      to: [authenticatedUser],
      using: sql`${userId} = auth.current_user_id()`,
    }),
  ];
};

export const chatMessagesPolicies = ({
  joinedColumnId,
  joinedTable,
}: {
  joinedColumnId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  joinedTable: AnyPgTable;
}) => {
  const ownedJoined = sql`${joinedColumnId} IN (
    SELECT id FROM ${joinedTable}
  WHERE user_id = auth.current_user_id()
  )`;

  return [
    pg.pgPolicy(`messages_select_policy`, {
      for: "select",
      to: [authenticatedUser],
      using: ownedJoined,
    }),
    pg.pgPolicy(`messages_insert_policy`, {
      for: "insert",
      to: [authenticatedUser],
      withCheck: ownedJoined,
    }),
    pg.pgPolicy(`messages_delete_policy`, {
      for: "delete",
      to: [authenticatedUser],
      using: ownedJoined,
    }),
  ];
};

export const chatApprovalsPolicies = ({
  messageId,
  messagesTable,
  conversationsTable,
}: {
  messageId: ExtraConfigColumn<PgColumnBaseConfig<ColumnType>>;
  messagesTable: AnyPgTable;
  conversationsTable: AnyPgTable;
}) => {
  const ownedMessage = sql`${messageId} IN (
    SELECT id FROM ${messagesTable}
  WHERE conversation_id IN (
    SELECT id FROM ${conversationsTable}
  WHERE user_id = auth.current_user_id()
  )
  )`;

  return [
    pg.pgPolicy(`approvals_select_policy`, {
      for: "select",
      to: [authenticatedUser],
      using: ownedMessage,
    }),
    pg.pgPolicy(`approvals_insert_policy`, {
      for: "insert",
      to: [authenticatedUser],
      withCheck: ownedMessage,
    }),
    pg.pgPolicy(`approvals_update_policy`, {
      for: "update",
      to: [authenticatedUser],
      // Only the user can approve, not the assistant
      using: sql`${ownedMessage} AND ${callerIsUser}`,
    }),
    // No delete policy: deleting an answered approval would allow a new one for the same message, which would run its tool calls twice
  ];
};

export const readonlyPolicies = ({ tableName }: { tableName: string }) => [
  pg.pgPolicy(`${tableName}_select_policy`, {
    for: "select",
    to: [authenticatedUser],
    using: sql`true`,
  }),
  pg.pgPolicy(`${tableName}_insert_policy`, {
    for: "insert",
    to: [authenticatedUser],
    withCheck: sql`false`,
  }),
  pg.pgPolicy(`${tableName}_update_policy`, {
    for: "update",
    to: [authenticatedUser],
    using: sql`false`,
  }),
  pg.pgPolicy(`${tableName}_delete_policy`, {
    for: "delete",
    to: [authenticatedUser],
    using: sql`false`,
  }),
];

// subscription.organization_subscription_is_valid is declared in the custom migration
// function_subscription_is_valid, not by Drizzle.
export const orgSubscriptionIsValid = ({ organizationId }: { organizationId: AnyPgColumn }) =>
  sql`subscription.organization_subscription_is_valid(${organizationId})`;

export const userBelongsToOrg = ({
  organizationId,
}: {
  organizationId: AnyPgColumn;
}) => sql`${organizationId} IN (
  SELECT organization_id FROM core.memberships
  WHERE user_id = auth.current_user_id()
)`;

const userIsOrgEditor = ({
  organizationId,
}: {
  organizationId: AnyPgColumn;
}) => sql`${organizationId} IN (
  SELECT m.organization_id FROM core.memberships m
  JOIN core.organizations o ON o.id = m.organization_id
  WHERE m.user_id = auth.current_user_id() AND m.role IN ('admin', 'accountant') AND core.organization_is_not_deleted(o.deleted_at)
)`;

export const userIsOrgAdmin = ({
  organizationId,
}: {
  organizationId: AnyPgColumn;
}) => sql`${organizationId} IN (
  SELECT m.organization_id FROM core.memberships m
  JOIN core.organizations o ON o.id = m.organization_id
  WHERE m.user_id = auth.current_user_id() AND m.role = 'admin' AND core.organization_is_not_deleted(o.deleted_at)
)`;

// auth.current_caller_can_write is declared in the custom migration
// function_current_caller_can_write, not by Drizzle.
const callerCanWrite = sql`(SELECT auth.current_caller_can_write())`;

// auth.current_caller is declared in the custom migration
// function_current_caller, not by Drizzle.
const callerIsUser = sql`auth.current_caller() = 'user'`;