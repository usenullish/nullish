import type { Route } from "./+types/orgs.$org-id.billing.settings_.document-templates.$id._index";
import { TemplateContentsServer } from "~/context/server/document-templates+contents.server";
import { useDocumentTemplate } from "~/context/contexts/document-template.context";
import { Pagination } from "~/components/core/pagination";
import { DocumentTemplateDetails } from "~/components/settings/document-templates/details/document-template-details";
import { BillingPath } from "~/navigation";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { TemplateContentsToolbar } from "~/components/settings/document-templates/contents/template-contents-toolbar";
import { TemplateContentsTable } from "~/components/settings/document-templates/contents/template-contents-table";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) =>
      BillingPath.create({ organizationId }).toSettings({ path: "/document-templates" }),
    label: ({ i18n }) => i18n.document_templates.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await TemplateContentsServer.create().listContentsByTemplateId(args);
};

// /orgs/:org-id/billing/settings/document-templates/:id
const DocumentTemplateDetailsPage = ({ loaderData }: Route.ComponentProps) => {
  const template = useDocumentTemplate();

  const contents = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-8">
      <DocumentTemplateDetails template={template} />

      <div className="flex flex-col gap-4">
        <TemplateContentsToolbar />

        <TemplateContentsTable contents={contents} />

        <Pagination count={contents.length} />
      </div>
    </div>
  );
};

export default DocumentTemplateDetailsPage;
