import type { Route } from "./+types/orgs.$org-id.team.members._index";
import { OrganizationMembersServer } from "~/context/server/organization-members.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { TeamTable } from "~/components/settings/team/list/team-table";

export const loader = async (args: Route.LoaderArgs) => {
  return await OrganizationMembersServer.create().listOrganizationMembers(args);
};

const TeamMembersPage = ({ loaderData }: Route.ComponentProps) => {
  const members = loaderData?.data ?? [];

  return (
    <ListPage>
      <TeamTable members={members} />

      <Pagination count={members.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default TeamMembersPage;
