import { Liquid, type LiquidOptions } from "liquidjs";

// The users can edit the templates and liquidjs has no limits by default: an endless loop would block the server.
// @see https://liquidjs.com/tutorials/security-model.html
const LIMIT_OPTIONS: Pick<
  LiquidOptions,
  | "strictVariables"
  | "ownPropertyOnly"
  | "parseLimit"
  | "renderLimit"
  | "memoryLimit"
> = {
  // the maximum length of a template, in characters
  parseLimit: 5_000_000,
  // the maximum time for one render, in milliseconds (2 seconds)
  renderLimit: 2_000,
  // the maximum amount of data a render can create. liquidjs's own count, not bytes.
  memoryLimit: 10_000_000,
  // an unknown variable is an error instead of an empty text
  strictVariables: true,
  // a template only sees the data we pass, not what JavaScript objects inherit.
  ownPropertyOnly: true,
};

const OPTIONS: LiquidOptions = {
  outputDelimiterLeft: "[[",
  outputDelimiterRight: "]]",
  tagDelimiterLeft: "[%",
  tagDelimiterRight: "%]",
  lenientIf: true,
  templates: {},
  ...LIMIT_OPTIONS
};

// TODO: duplicated in the templates app for preview mode
const liquidHtml = new Liquid({ ...OPTIONS, outputEscape: "escape" });

const liquidText = new Liquid(OPTIONS);

export const renderHtmlTemplate = ({
  template,
  data,
}: {
  template: string;
  data: object;
}): Promise<string> => liquidHtml.parseAndRender(template, data);

export const renderTextTemplate = ({
  template,
  data,
}: {
  template: string;
  data: object;
}): Promise<string> => liquidText.parseAndRender(template, data);
