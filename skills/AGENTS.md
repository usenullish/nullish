# skills

The references of the `nullish` skill, which users install in their own agent (Claude Code, Codex, …), so that it knows accounting, invoicing or payroll and how to do them with nullish. They are written here and copied to the `references/` folder of a separate repository by a GitHub Action. The `SKILL.md` lives in that repository, not here.

They are for the agents of our users, not for the agents working on this repository.

## References

One file per job, in `references/`.

| File                       | Covers                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `references/accounting.md` | Debit and credit, choosing accounts, journal entries, fixing mistakes, reading the reports |
| `invoicing.md`             | Draft, check, open, record the payment                                                     |
| `bank-reconciliation.md`   | Matching the bank movements with invoices and journal entries                              |
| `vat.md`                   | Net or effective method, preparing and checking the declaration                            |
| `payroll.md`               | Setup, generating the payslips, checking, issuing, paying                                  |
| `year-end.md`              | Checking the accounts, closing the year, salary certificates and yearly payroll statements |
| `migrations.md`            | Bexio, Banana, any other software, and payroll during the year                             |

`document-templates.md`, the PDFs of the invoices and payslips, is written in the [document-templates](https://github.com/usenullish/document-templates) repository and copied from there.

## Content

Each reference contains, in this order:

1. **The basics**: what the job is, the terms and the Swiss rules, for a model that does not know them.
2. **The steps in nullish**, in order, with the tools to use.
3. **What to check** before moving on.
4. **When to stop and ask the user**, always before anything that cannot be undone.
5. **The docs pages to read** for the details.

## Rules

- **No repetition.** The rules common to all jobs (amounts, dates, updates, asking the user) are in the `SKILL.md`. The basics of accounting are in `references/accounting.md`, the other references point to it.
- **MCP first.** Name the MCP tools. Use the REST API only for what MCP does not have, e.g. running a migration. It needs its own API key.
- **Verify before writing.** Check every tool, route and behavior in the code (`packages/server/src/api`) and every flow in `docs/en`.
- **No rates or thresholds.** Explain what they are and let the agent read the values from nullish.
- **No copy of the docs.** Link to the page, or name its slug for `get_docs_page`, instead of repeating it.
- **No advice.** The references explain the rules, they do not replace a fiduciary. When the answer depends on a judgment about tax or law, the agent says so and asks the user.
- **No real data.** Examples use made-up names and amounts.
- **Keep in sync.** A change to a tool or a flow updates the references that use it.
