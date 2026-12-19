import { DEFAULT_TEMPLATE } from "~/context/constants/templates.constants";

export const readPdfTemplate = (formData: FormData) =>
  formData.get("template") === DEFAULT_TEMPLATE
    ? { type: DEFAULT_TEMPLATE, language: formData.get("language") }
    : { type: "custom", id: formData.get("templateId") };
