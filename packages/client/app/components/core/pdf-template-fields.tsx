import { useId, useState } from "react";
import type { Nullable } from "@usenullish/nullish-common";
import type { DocumentType } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { Field, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useDefaultTemplateLanguages, useFormatLanguage } from "~/kit/format/language.hooks";
import { DEFAULT_TEMPLATE } from "~/context/constants/templates.constants";

export const PdfTemplateFields = ({
  type,
  templates: allTemplates,
  contents,
  language,
}: {
  type: DocumentType;
  templates: Api["DocumentTemplates"]["Client"]["GetDocumentTemplatesResponse"]["data"];
  contents: Api["TemplateContents"]["Client"]["GetTemplateContentsResponse"]["data"];
  language: Api["TemplateContents"]["Client"]["TemplateContent"]["language"];
}) => {
  const { i18n } = useI18n();
  const formatLanguage = useFormatLanguage();
  const defaultLanguages = useDefaultTemplateLanguages();
  const templateId = useId();
  const contentId = useId();

  const templates = allTemplates.filter((template) => template.type === type);

  const [selectedTemplateId, setSelectedTemplateId] = useState<
    Nullable<Api["DocumentTemplates"]["Client"]["DocumentTemplate"]["id"] | typeof DEFAULT_TEMPLATE>
  >(
    templates.length === 0
      ? DEFAULT_TEMPLATE
      : templates.length === 1
        ? (templates[0]?.id ?? null)
        : null,
  );

  const isDefaultTemplate = selectedTemplateId === DEFAULT_TEMPLATE;

  const items = [
    { value: DEFAULT_TEMPLATE, label: i18n.document_templates.label.default_template },
    ...templates.map(({ id, name }) => ({ value: id, label: name })),
  ];

  const templateContents = contents.filter((content) => content.templateId === selectedTemplateId);

  const contentItems = isDefaultTemplate
    ? defaultLanguages
    : templateContents.map((content) => ({
        value: content.id,
        label: formatLanguage(content.language),
      }));

  const defaultContentId = isDefaultTemplate
    ? (contentItems.find(({ value }) => value === language)?.value ?? null)
    : (templateContents.find((content) => content.language === language)?.id ??
      (templateContents.length === 1 ? (templateContents[0]?.id ?? null) : null));

  return (
    <>
      <Field>
        <FieldLabel htmlFor={templateId}>
          {i18n.document_templates.label.document_template}
        </FieldLabel>
        <Select
          items={items}
          name="template"
          value={selectedTemplateId}
          onValueChange={(value: Nullable<string>) => setSelectedTemplateId(value)}
          required
        >
          <SelectTrigger id={templateId} className="w-full">
            <SelectValue placeholder={i18n.document_templates.label.select_template} />
          </SelectTrigger>
          <SelectContent>
            {items.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor={contentId}>{i18n.core.label.language}</FieldLabel>
        <Select
          key={selectedTemplateId}
          items={contentItems}
          name={isDefaultTemplate ? "language" : "templateId"}
          defaultValue={defaultContentId}
          required
        >
          <SelectTrigger id={contentId} className="w-full">
            <SelectValue placeholder={i18n.document_templates.label.select_language} />
          </SelectTrigger>
          <SelectContent>
            {contentItems.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </>
  );
};
