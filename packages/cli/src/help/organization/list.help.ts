import { cyan, lime, magenta, yellow } from "../../utils/colors";
import { OPTION_HELP, ORGANIZATION_LIST_DESCRIPTION, TITLE_AND_VERSION } from "../../_constants";
import { log } from "../../utils/log";

const usage = `Usage: ${lime("nullish")} ${cyan("organization")} ${magenta("list")} ${yellow("[options]")}

Options:
  ${OPTION_HELP}
`;

const help = `${TITLE_AND_VERSION}

${ORGANIZATION_LIST_DESCRIPTION}

${usage}
`;

export const logHelpOrganizationList = () => log(help);
