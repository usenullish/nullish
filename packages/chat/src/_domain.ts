import type { ChatCompletionFunctionTool } from "openai/resources/chat/completions";
import { ChatTool } from "./_tools";
import { isNullish, nonNullish, type Nullable } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import {
  CREATE_ORGANIZATION_TOOL,
  LIST_ORGANIZATIONS_TOOL,
  ORGANIZATION_TOOLS,
  OrganizationIdArg,
} from "./_constants";

type ChatDomain = Api["Chat"]["Client"]["ChatDomain"];

const findOrganizationIdArg = ({ tool }: { tool: ChatTool }): Nullable<OrganizationIdArg> => {
  if (ORGANIZATION_TOOLS.includes(tool.name)) {
    return OrganizationIdArg.ID;
  }

  if (tool.takesOrganizationId) {
    return OrganizationIdArg.ORGANIZATION_ID;
  }

  return null;
};

// The organization is set by the chat on each call, so the model never has to pass it and cannot
// pass another one - in other word: this is for the model. Without it, every organization tool would
// show an organizationId argument marked as required. The model would then have to fill in a value it doesn't need.
const omitOrganizationId = ({ tool }: { tool: ChatTool }): ChatTool => {
  const { parameters } = tool;
  const organizationIdArg = findOrganizationIdArg({ tool });

  if (isNullish(parameters?.properties) || isNullish(organizationIdArg)) {
    return tool;
  }

  const { [organizationIdArg]: _, ...otherProperties } = parameters.properties;

  const restrictedTool: ChatCompletionFunctionTool = {
    ...tool.definition,
    function: {
      ...tool.definition.function,
      parameters: {
        ...parameters,
        properties: otherProperties,
        required: parameters.required?.filter((key) => key !== organizationIdArg),
      },
    },
  };

  return ChatTool.create({ definition: restrictedTool, annotations: tool.annotations });
};

export const domainTools = ({
  tools,
  domain,
}: {
  tools: ChatTool[];
  domain: ChatDomain;
}): ChatTool[] => {
  const chatTools = tools.filter(({ name }) => name !== CREATE_ORGANIZATION_TOOL);

  // Without an organization, nothing injects the organizationId: the model passes it itself
  if (domain.type === "unscoped") {
    return chatTools;
  }

  const orgChatTools = chatTools.filter(({ name }) => name !== LIST_ORGANIZATIONS_TOOL);

  return orgChatTools.map((tool) => omitOrganizationId({ tool }));
};

export const domainArgs = ({
  tool,
  domain,
}: {
  tool: ChatTool;
  domain: ChatDomain;
}): Record<string, unknown> => {
  const organizationIdArg = findOrganizationIdArg({ tool });

  return domain.type === "organization" && nonNullish(organizationIdArg)
    ? { [organizationIdArg]: domain.organizationId }
    : {};
};
