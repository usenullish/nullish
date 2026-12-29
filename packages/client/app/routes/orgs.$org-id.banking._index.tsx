import type { Route } from "./+types/orgs.$org-id.banking._index";
import { BankRelationSummariesServer } from "~/context/server/bank-relation-summaries.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { BankRelationsTable } from "~/components/banking/list/bank-relations-table";
import { BankRelationsToolbar } from "~/components/banking/list/bank-relations-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await BankRelationSummariesServer.create().listBankRelationSummaries(args);
};

const BankPage = ({ loaderData }: Route.ComponentProps) => {
  const bankRelationSummaries = loaderData?.data ?? [];

  return (
    <ListPage>
      <BankRelationsToolbar />

      <BankRelationsTable bankRelationSummaries={bankRelationSummaries} />

      <Pagination count={bankRelationSummaries.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

// /orgs/:orgId/bank
export default BankPage;
