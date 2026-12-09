import { logHelpOrganization } from "../help/organization/help";
import { logHelpOrganizationDelete } from "../help/organization/delete.help";
import { logHelpOrganizationList } from "../help/organization/list.help";
import { error } from "../utils/log";
import { organizationDelete } from "./_organization/delete";
import { organizationList } from "./_organization/list";

export const organization = async (args?: string[]) => {
  const [subCommand] = args ?? [];

  switch (subCommand) {
    case "list":
      await organizationList(args);
      break;

    case "delete":
      await organizationDelete(args);
      break;

    default:
      error("Unknown subcommand.");
      logHelpOrganization();
  }
};

export const helpOrganization = (args?: string[]) => {
  const [subCommand] = args ?? [];

  switch (subCommand) {
    case "list":
      logHelpOrganizationList();
      break;

    case "delete":
      logHelpOrganizationDelete();
      break;

    default:
      logHelpOrganization();
  }
};
