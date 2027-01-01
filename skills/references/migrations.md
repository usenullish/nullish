# Migrations

How to switch to nullish from another accounting software: choose what to bring, import it from Bexio or Banana, or book the opening balances by hand, then check the result. For debit and credit and choosing accounts, see [accounting.md](accounting.md).

## The basics

A company that switches does not start from zero: it has money in the bank, unpaid bills, a loan, a capital, maybe losses from previous years. nullish has to know them on the day of the switch, or its balance sheet is wrong from the start.

There are two ways to bring them:

| Way                     | What it brings                                               | When                                                                                         |
| ----------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| **Balances**            | What each account holds on one day, booked as a single entry | A fresh start, best on the first day of a year. The history stays in the old software        |
| **Journal**, Bexio only | Every past entry, one by one                                 | Switching from Bexio during a year, or when past years, reports or VAT are wanted in nullish |

With Bexio, do not import both for the same year: the journal already starts with its opening balances, which would be booked twice.

### What an opening balance contains

It is the balance sheet of the old software on the last day before the switch:

- **Only assets, liabilities and equity.** On the first day of a year, income and expenses start at zero. The exception is Banana during a year: its balances also include the income and expenses since the beginning of the year.
- **It balances by itself**: assets = liabilities + equity. The result of the previous years is part of the equity.
- **A loss is not an expense of the new year.** It reduces the equity, so it is on the debit side.

If the figures do not balance, one is missing or wrong. **Never invent a line to fill the gap**, and never put the difference on the capital: the capital is a known amount. Typical missing ones are a loan from the owner, unpaid bills, VAT or social insurances still owed, and the result of the last year.

## Choose the way

Ask the user:

1. Which software do they come from, and can they export files from it?
2. From which day do they want to use nullish? The first day of a year is the simplest.
3. Do they need the past entries in nullish, or is the old software enough to look them up?
4. Do they declare VAT, and up to which day was it declared in the old software?
5. Were salaries already paid this year?

| From                                       | Way                                                             |
| ------------------------------------------ | --------------------------------------------------------------- |
| Bexio                                      | [Import the files](#import-from-bexio-or-banana)                |
| Banana                                     | [Import the file](#import-from-bexio-or-banana), balances only  |
| Any other, e.g. AbaNinja, or a spreadsheet | [Book the opening balances](#any-other-software)                |
| Salaries already paid this year            | In addition, [carry over the payroll](#payroll-during-the-year) |

For Bexio and Banana, always use the import instead of booking the entries yourself: it checks the files, and either everything is imported or nothing is.

## Import from Bexio or Banana

The MCP tools do not run migrations. Either the user does it in the application, under **Migrations → Import**, or you do it with the REST API. The pages `migration/bexio` and `migration/banana` say which files to export, and how. Only admins see the menu.

### 1. Prepare

- **Periods.** `list_periods`: there must be an open one for each year of the journal, and for the date of the balances. Create the missing ones with `create_period`.
- **VAT.** If the entries of the journal carry VAT, the VAT number and the methods of each of those years must exist: `list_vat_settings`, `list_vat_methods`. See [vat.md](vat.md). The VAT rates need the codes used in the journal.
- **Date of the balances.**
  - Bexio: the first day of the fiscal year.
  - Banana: the first day of the year, or the day before the switch, e.g. 30 June to start on 1 July.
- **Nothing booked twice.** `list_journal_entries`: if the user already booked an opening entry or entries of the same time, sort it out with them first.

### 2. Run it with the REST API

The base URL, the key and the full schemas are on the page `developers/api`.

| Step                     | Request                                                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| Create the migration     | `POST /organizations/{organizationId}/migrations` with `{ "provider": "bexio" }` or `"banana"` |
| Bexio: add each file     | `POST /migrations/{migrationId}/datasets`, as a form with `file` and `type`                    |
| Banana: add the one file | `POST /migrations/{migrationId}/bundles`, as a form with `file` and `types`, repeated          |
| Check what was added     | `GET /migrations/{migrationId}/datasets`                                                       |
| Run it                   | `POST /migrations/{migrationId}/run`, which returns a `jobId`                                  |
| Follow it                | `GET /migrations/{migrationId}/run/jobs/{jobId}` until `completed` or `failed`                 |

- The types are `accounts`, `clients`, `balances`, `journal` and `invoices`. Banana only has the first three.
- `balances` also needs `validOn`, a plain date such as `2027-01-01`.
- A file can be up to 500 KB. For a long history, export the journal by year or by quarter and add several files.

For example, with Banana:

```sh
curl https://api.nullish.ch/migrations/<migrationId>/bundles \
  -H "Authorization: Bearer $NULLISH_API_KEY" \
  -F "file=@export.jcsv" \
  -F "types=accounts" -F "types=clients" -F "types=balances" \
  -F "validOn=2027-01-01"
```

Show the user what will be imported and wait for their agreement before running it. **A migration that succeeded cannot be undone**: its entries are locked and it cannot be deleted.

### 3. If it fails

Nothing was imported. The `reason` of the job says why:

| Reason                                         | What to do                                                           |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| A period is missing                            | Create it                                                            |
| No VAT settings, or a year without VAT methods | Set them up                                                          |
| VAT codes that cannot be resolved              | Create the rate with this exact code and percentage                  |
| Unknown accounts                               | Add the chart of accounts to the migration, or create the accounts   |
| The opening balances are not balanced          | Export the balance sheet again, and compare it with the old software |

If the fix is in nullish, run the same migration again. If a file is wrong or missing, delete the migration with `DELETE /migrations/{migrationId}` and start a new one: files can only be added or changed before the first run.

## Any other software

Book the balances as **one** journal entry. This is the only opening entry booked by hand: nullish books those of the following years itself, when a year is closed.

### 1. Get the figures

Ask for the balance sheet of the old software on the last day before the switch, once the year is closed there. If the user only gives a few amounts, e.g. the bank and a loss, ask for the rest: it is rarely everything.

If the last year is not finished yet, wait, or agree with the user that the balances may still change. An entry booked by hand can be corrected as long as its period is open.

### 2. Match the accounts

`list_accounts`, then give each line of the balance sheet its account in nullish. Codes can differ from one software to another: match what the account is, not only its number.

| What                                           | Account                     | Side                      |
| ---------------------------------------------- | --------------------------- | ------------------------- |
| Bank                                           | 1020, one per bank account  | debit                     |
| Unpaid invoices to clients                     | 1100 Trade receivables      | debit                     |
| Shares, funds, ETF                             | To create, see below        | debit                     |
| Computers, furniture, at their remaining value | 1520, 1510                  | debit                     |
| Unpaid supplier bills                          | 2000 Trade payables         | credit                    |
| VAT still owed                                 | 2200                        | credit                    |
| Loan from a bank                               | 2400                        | credit                    |
| Money the company owes to its shareholder      | 2560                        | credit                    |
| Capital, LLC and corporation                   | 2800, the registered amount | credit                    |
| Profits or losses carried forward, same        | 2970                        | credit, debit for a loss  |
| Result of the last year, not decided yet, same | 2979                        | credit, debit for a loss  |
| Sole proprietorship: everything that is left   | 2800                        | credit, debit if negative |

- **Sole proprietorship**: the capital includes the profits and losses of all the previous years, so the loss has no line of its own.
- **Shares, funds, ETF**: the default chart has no account for them. It depends on whether they are kept for a short or a long time, so ask the user, then create it with `create_account`, in class 1 with the type `asset`. Use the value of the old balance sheet, not the price of today.
- **Foreign currency**: use the value in francs of the old balance sheet.

### 3. Show it, then book it

Show the user the full list with accounts, sides and both totals, and wait for their agreement. Then `create_journal_entry`, once:

- `validOn` is the first day of the period.
- All the lines in the same entry, with no `vatRateId`.
- **Do not use 9100 or 9101.** Debit the assets and credit the debts and the equity directly. An amount left on 9100 is missing from the balance sheet, which then shows "Assets and liabilities do not balance."

For example, an LLC with 18,000.00 in the bank, an ETF worth 5,000.00, a capital of 20,000.00, a loan of 7,000.00 from its owner, and a loss of 4,000.00 last year:

| Account                 | Debit     | Credit    |
| ----------------------- | --------- | --------- |
| 1020 Bank               | 18,000.00 |           |
| The account for the ETF | 5,000.00  |           |
| 2979 Result             | 4,000.00  |           |
| 2560 Shareholder        |           | 7,000.00  |
| 2800 Capital            |           | 20,000.00 |
| Total                   | 27,000.00 | 27,000.00 |

### 4. Clients and past entries

- **Clients**: `create_client` for each, from an export or a list. Check with `list_clients` that they are not there already.
- **Unpaid invoices**: they are in the balance of 1100. Do not create them again in nullish, or the sale is booked twice. When one is paid, debit the bank and credit 1100. If VAT is declared when the client pays, ask how this one was declared.
- **Entries since the beginning of the year**: if there are only a few, book them one by one with their real dates. If there are many, tell the user what it involves before starting: waiting for the first day of the next year may be simpler.

## If it goes wrong

**Do not stack corrections.** An entry named "Correction" that only makes the totals match hides the mistake, and the next one makes it worse. If the opening entry is wrong:

1. Stop, and list the entries booked so far with `list_journal_summaries`.
2. Find out which figure or which side is wrong, by comparing with the old balance sheet.
3. Show the user what you will change and wait for their agreement.
4. Fix the entry itself with `update_journal_entry`, or delete it and its corrections with `delete_journal_entry` and book it once more.

An imported entry is locked: see how to correct it in [accounting.md](accounting.md).

If the balance sheet does not balance, look at the accounts of the type `closing` with `get_account_balances`: an amount on 9100 or 9101 is nearly always the reason.

## Payroll during the year

The yearly maximums and the salary certificates count from January. If salaries were already paid this year, bring those months along too:

1. Set up the payroll as if it had started on 1 January, with everyone paid this year, those who left included. See [payroll.md](payroll.md).
2. For one month, generate the payslips and compare each draft with the payslip of the old software. Correct the draft until they match.
3. Once the user agrees, `carry_over_payslips` with the status `paid`, or `issued` if the salary is still to pay. **It cannot be undone.**
4. Repeat with the next month. Never skip one or change the order: a month needs the previous ones.

Carrying over books nothing, because these salaries are already in the accounting, through the journal or the balances imported. If they are not, issue the payslips instead.

With opening balances on 1 January, the salaries paid since then are not in nullish yet: agree with the user how they get there before choosing.

## Check

Compare with the old software, on the same day:

- **Balance sheet**: `get_balance_sheet`, account by account, not only the totals. The bank accounts must match the bank statements.
- **Income statement**, if the journal or balances during the year were imported: `get_income_statement`, for each year.
- **It balances**: assets = liabilities + equity + the result of the period. Everything of the type `closing` is at zero, unless the closing entries of the old software were imported.
- **One opening only**: no second opening entry for the same year, and no unexplained correction.
- **Invoices from Bexio**: count them. Only paid ones are imported, and one that does not match the journal or its client is left out **without an error**. Compare with the export and tell the user which ones are missing.
- **VAT**, if a journal was imported: compare a period already filed with `get_vat_declaration`. With the effective method, imported journals have not been verified: do not file a declaration based on them before the user or their fiduciary has checked it.

Then close the past years that were imported, the oldest first. If their closing entries came along in the journal, use `close_period` with the mode `status_only`, so that nothing is booked twice. See [year-end.md](year-end.md).

## Ask the user

- The balances do not balance, or an amount has no explanation.
- An account of the old software has no clear equivalent.
- Shares, loans, or money between the company and its owner.
- Before running a migration, booking the opening entry, deleting entries, carrying over payslips or closing a year.

Tell the user to keep the old software or its exports: the documents of past years must be kept, usually for ten years.

## Documentation

Pages for `get_docs_page`:

- `migration/bexio`: the files to export and the import.
- `migration/banana`: the same for Banana, and what is booked by hand afterwards.
- `migration/payroll`: switching the payroll during the year.
- `accounting/periods`: the periods and their closing.
- `developers/api`: the REST API and its keys.
