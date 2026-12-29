import { useDocumentTemplate } from "~/context/contexts/document-template.context";
import { TemplateContentActions } from "~/components/settings/document-templates/contents/template-content-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { useFormatLanguage } from "~/kit/format/language.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import type { Api } from "@usenullish/nullish-schema/server";

export const TemplateContentsTable = ({
  contents,
}: {
  contents: Api["TemplateContents"]["Client"]["GetTemplateContentsResponse"]["data"];
}) => {
  const { i18n } = useI18n();
  const template = useDocumentTemplate();
  const formatLanguage = useFormatLanguage();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{i18n.core.label.language}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {contents.length === 0 ? (
          <TableRow>
            <TableCell colSpan={2} className="text-muted-foreground">
              <ListEmpty label={i18n.template_contents.text.empty} />
            </TableCell>
          </TableRow>
        ) : (
          contents.map((content) => (
            <TableRow key={content.id}>
              <TableCell>{formatLanguage(content.language)}</TableCell>
              <TableCell className="w-px">
                <TemplateContentActions content={content} templateId={template.id} />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
