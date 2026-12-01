export enum MigrationProvider {
  BEXIO = "bexio",
  BANANA = "banana",
}

export enum MigrationStatus {
  DRAFT = "draft",
  SUCCEEDED = "succeeded",
  FAILED = "failed",
}

export enum MigrationDatasetType {
  ACCOUNTS = "accounts",
  CLIENTS = "clients",
  BALANCES = "balances",
  JOURNAL = "journal",
  INVOICES = "invoices",
}
