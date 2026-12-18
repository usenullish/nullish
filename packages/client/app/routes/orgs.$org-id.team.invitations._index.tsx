import type { Route } from "./+types/orgs.$org-id.team.invitations._index";
import { InvitationsServer } from "~/context/server/invitations.server";
import { Pagination } from "~/components/core/pagination";
import { InvitationsTable } from "~/components/settings/team/invitations/list/invitations-table";
import { InvitationsToolbar } from "~/components/settings/team/invitations/list/invitations-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await InvitationsServer.create().listInvitations(args);
};

const TeamInvitationsPage = ({ loaderData }: Route.ComponentProps) => {
  const invitations = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <InvitationsToolbar />

      <InvitationsTable invitations={invitations} />

      <Pagination count={invitations.length} />
    </div>
  );
};

export default TeamInvitationsPage;
