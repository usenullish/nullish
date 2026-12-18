import type { Route } from "./+types/orgs.$org-id.billing.settings.document-templates._index";
import { DocumentTemplatesServer } from "~/context/server/document-templates.server";
import { Pagination } from "~/components/core/pagination";
import { DocumentTemplatesTable } from "~/components/settings/document-templates/list/document-templates-table";
import { DocumentTemplatesToolbar } from "~/components/settings/document-templates/list/document-templates-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await DocumentTemplatesServer.create().listDocumentTemplates(args);
};

const OrganizationDocumentTemplatesPage = ({ loaderData }: Route.ComponentProps) => {
  const templates = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <DocumentTemplatesToolbar />

      <DocumentTemplatesTable templates={templates} />

      <Pagination count={templates.length} />
    </div>
  );
};

export default OrganizationDocumentTemplatesPage;
