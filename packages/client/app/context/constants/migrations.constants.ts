import { MigrationProvider } from "@usenullish/nullish-schema/db";

export const MIGRATION_PROVIDER_NAMES: Record<MigrationProvider, string> = {
  [MigrationProvider.BEXIO]: "Bexio",
  [MigrationProvider.BANANA]: "Banana",
};
