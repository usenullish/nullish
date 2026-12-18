import type { Route } from "./+types/orgs.$org-id.accounting.journal._index";
import { JournalSummariesServer } from "~/context/server/journal-summaries.server";
import { Pagination } from "~/components/core/pagination";
import { JournalTable } from "~/components/journal/list/journal-table";
import { JournalToolbar } from "~/components/journal/list/journal-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await JournalSummariesServer.create().listJournalSummaries(args);
};

// /orgs/:orgId/journal
const JournalPage = ({ loaderData }: Route.ComponentProps) => {
  const journalSummaries = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <JournalToolbar />

      <JournalTable journalSummaries={journalSummaries} />

      <Pagination count={journalSummaries.length} />
    </div>
  );
};

export default JournalPage;
