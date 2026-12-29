import type { Route } from "./+types/orgs.$org-id.settings.document-templates._index";
import { DocumentTemplatesServer } from "~/context/server/document-templates.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { DocumentTemplatesTable } from "~/components/settings/document-templates/list/document-templates-table";
import { DocumentTemplatesToolbar } from "~/components/settings/document-templates/list/document-templates-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await DocumentTemplatesServer.create().listDocumentTemplates(args);
};

const OrganizationDocumentTemplatesPage = ({ loaderData }: Route.ComponentProps) => {
  const templates = loaderData?.data ?? [];

  return (
    <ListPage>
      <DocumentTemplatesToolbar />

      <DocumentTemplatesTable templates={templates} />

      <Pagination count={templates.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default OrganizationDocumentTemplatesPage;
