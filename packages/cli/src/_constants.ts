import { grey, yellow } from "./utils/colors";
import { version } from "../../../package.json";

export const TITLE_AND_VERSION = `Nullish CLI ${grey(`v${version}`)}`;

export const OPTION_HELP = `${yellow("-h, --help")}           Output usage information`;

export const USER_DESCRIPTION = "Manage users";
export const USER_LIST_DESCRIPTION = "List the users";

export const ORGANIZATION_DESCRIPTION = "Manage organizations";
export const ORGANIZATION_LIST_DESCRIPTION = "List the organizations";
export const ORGANIZATION_DELETE_DESCRIPTION =
  "Delete an organization, their records and audit logs";

export const SUBSCRIPTION_DESCRIPTION = "Manage the subscriptions";
export const SUBSCRIPTION_BOOTSTRAP_DESCRIPTION =
  "Set up the plans, products, tax rates and settings of a fresh install from a file";
export const SUBSCRIPTION_PLAN_DESCRIPTION = "Manage the plans of the subscriptions";
export const SUBSCRIPTION_PLAN_LIST_DESCRIPTION = "List the plans";
export const SUBSCRIPTION_PLAN_CREATE_DESCRIPTION = "Create a plan";
export const SUBSCRIPTION_PLAN_UPDATE_DESCRIPTION =
  "Change the maximum members and employees of a plan";
export const SUBSCRIPTION_PLAN_DISABLE_DESCRIPTION = "Disable a plan";
export const SUBSCRIPTION_CUSTOM_PRODUCT_DESCRIPTION = "Manage the products of the custom plans";
export const SUBSCRIPTION_CUSTOM_PRODUCT_LIST_DESCRIPTION = "List the products";
export const SUBSCRIPTION_CUSTOM_PRODUCT_CREATE_DESCRIPTION = "Create the product of a plan";
export const SUBSCRIPTION_CUSTOM_PRODUCT_DELETE_DESCRIPTION = "Delete a product";
export const SUBSCRIPTION_EXTERNAL_PRODUCT_DESCRIPTION =
  "Manage the products of the plans at a provider";
export const SUBSCRIPTION_EXTERNAL_PRODUCT_LIST_DESCRIPTION = "List the products";
export const SUBSCRIPTION_EXTERNAL_PRODUCT_CREATE_DESCRIPTION = "Create the product of a plan";
export const SUBSCRIPTION_EXTERNAL_PRODUCT_DELETE_DESCRIPTION = "Delete a product";
export const SUBSCRIPTION_SETTINGS_DESCRIPTION = "Manage the initial plan and the grace days";
export const SUBSCRIPTION_SETTINGS_SHOW_DESCRIPTION = "Show the initial plan and the grace days";
export const SUBSCRIPTION_SETTINGS_UPDATE_DESCRIPTION =
  "Change the initial plan and the grace days";
export const SUBSCRIPTION_TAX_RATE_DESCRIPTION = "Manage the tax rates of the subscriptions";
export const SUBSCRIPTION_TAX_RATE_LIST_DESCRIPTION = "List the tax rates";
export const SUBSCRIPTION_TAX_RATE_CREATE_DESCRIPTION = "Create a tax rate";
export const SUBSCRIPTION_TAX_RATE_DISABLE_DESCRIPTION = "Disable a tax rate";
export const SUBSCRIPTION_TRIAL_DESCRIPTION = "Manage the running trials";
export const SUBSCRIPTION_TRIAL_LIST_DESCRIPTION = "List the running trials";
export const SUBSCRIPTION_TRIAL_EXTEND_DESCRIPTION = "Extend the end of a trial";

export const INSTANCE_DESCRIPTION = "Manage the instance";
export const INSTANCE_RULES_DESCRIPTION =
  "Manage the maximum organizations and members of the instance";
export const INSTANCE_RULES_SHOW_DESCRIPTION =
  "Show the maximum organizations and members of the instance";
export const INSTANCE_RULES_UPDATE_DESCRIPTION =
  "Change the maximum organizations and members of the instance";
