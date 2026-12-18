# assets

Static assets shared by several packages, e.g. by `client` and `jobs`: for now, the translated names of the default accounts and wage types, and of the contributions.

- It sits right after `common` and depends on nothing else.
- Only what more than one package uses. A text only shown in the app stays in the dictionaries of `client`.
- Each kind of asset has its own entry, e.g. `@usenullish/nullish-assets/i18n`. There is no default entry: importing the package itself throws.

## i18n

- The dictionaries are in `src/i18n/_assets`: `en.json`, `fr.json`, `de.json` and `it.json`. A new or changed text is always added in the four languages, never in English only.
- The texts are grouped by module, then by entity, and keyed by code: `ledger.accounts`, `payroll.wage_types` and `payroll.contributions`.
- These are the names of the defaults only. The name a user gives to an account or a wage type comes first: `name ?? names.get(code) ?? code`.
- `en.json` is the source of the schemas. After adding, renaming or removing keys, run `bun run i18n` in `packages/assets` to regenerate `i18n.ts` (`I18nLexiconSchema` and the inferred `I18nLexicon` type), never edit it by hand. The loaders parse every language with it, so a dictionary with a missing or extra key fails to load.
- `loadLexiconLanguage({ lang })` loads a single language. Only English is imported upfront.
