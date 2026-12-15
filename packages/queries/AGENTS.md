# queries

Query helpers shared by `migration`, `engine` and `jobs`: SQL fragments (e.g. the conversion of amounts to the base currency) and statements (e.g. inserting a journal entry and its postings).

- It sits between `db` and `migration`: it depends on `common`, `db` and `schema`, never on a package above it.
- Only what more than one package uses. A helper used by a single package stays in that package.
- Helpers take the `tx` of the caller and run in its transaction, so that the row-level security of its user context applies.
- `convertToBaseCurrency` stays in `schema` as long as the account balances materialized view is built with it.
