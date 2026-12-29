import type { Route } from "./+types/orgs.$org-id.team.invitations._index";
import { InvitationsServer } from "~/context/server/invitations.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { InvitationsTable } from "~/components/settings/team/invitations/list/invitations-table";
import { InvitationsToolbar } from "~/components/settings/team/invitations/list/invitations-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await InvitationsServer.create().listInvitations(args);
};

const TeamInvitationsPage = ({ loaderData }: Route.ComponentProps) => {
  const invitations = loaderData?.data ?? [];

  return (
    <ListPage>
      <InvitationsToolbar />

      <InvitationsTable invitations={invitations} />

      <Pagination count={invitations.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default TeamInvitationsPage;
