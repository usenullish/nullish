import type { LoaderFunctionArgs } from "react-router";
import { DocumentTemplatesServer } from "~/context/server/document-templates.server";
import { TemplateContentsServer } from "~/context/server/document-templates+contents.server";

export const loadPdfTemplates = async (args: LoaderFunctionArgs) => {
  const templates = await DocumentTemplatesServer.create().listAllDocumentTemplates(args);

  const contents = await TemplateContentsServer.create().listAllContents({
    args,
    templateIds: (templates?.data ?? []).map(({ id }) => id),
  });

  return { templates, contents };
};
