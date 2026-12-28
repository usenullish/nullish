# Accounting

How double-entry accounting works in Switzerland, and how to book entries, choose accounts, correct mistakes and read the reports in nullish.

## The basics

### Debit and credit

Every journal entry moves an amount from one or more accounts (credit) to one or more others (debit). The total debit always equals the total credit.

Debit and credit do not mean "plus" and "minus". It depends on the type of the account:

| Type        | What it is                                       | Increases on | Decreases on |
| ----------- | ------------------------------------------------ | ------------ | ------------ |
| `asset`     | What the company owns: bank, receivables, stock  | debit        | credit       |
| `liability` | What it owes: suppliers, VAT, loans              | credit       | debit        |
| `equity`    | What belongs to the owners: capital, reserves    | credit       | debit        |
| `income`    | What it earns: sales, interest received          | credit       | debit        |
| `expense`   | What it spends: rent, salaries, purchases        | debit        | credit       |
| `closing`   | Technical accounts for opening and closing years |              |              |

A bank statement is written from the point of view of the bank, so it is the other way around: money arriving is a "credit" on the statement, but a debit on the bank account in the accounting.

To find the two sides, ask two questions:

1. Did money move? The bank account is debited when it arrives, credited when it leaves.
2. Why? That is the other account: an expense, an income, a debt, something the company now owns.

### The chart of accounts

Swiss accounts are numbered. The first digit gives the class:

| Class | Content                                                               |
| ----- | --------------------------------------------------------------------- |
| 1     | Assets                                                                |
| 2     | Liabilities and equity (equity starts with 28 and 29)                 |
| 3     | Income from sales and services                                        |
| 4     | Costs of materials, goods and services bought to be resold or used up |
| 5     | Personnel                                                             |
| 6     | Other operating expenses, plus financial costs and income (69)        |
| 8     | Non-operating and extraordinary items, direct taxes                   |
| 9     | Closing                                                               |

### Periods

A period is a fiscal year. An entry belongs to the period its date falls in, and is only accepted if that period is open. What counts is when the service was provided or the goods delivered, not when the bill was paid.

## Everyday entries

The codes below are those of the default chart of accounts. The user may have changed it, so always look the account up.

| What happened                                             | Debit                      | Credit                    |
| --------------------------------------------------------- | -------------------------- | ------------------------- |
| Expense paid from the bank, e.g. office material          | 6500 Office material       | 1020 Bank                 |
| Supplier bill received, paid later                        | the expense                | 2000 Trade payables       |
| That bill is paid                                         | 2000 Trade payables        | 1020 Bank                 |
| Expense paid with the company credit card                 | the expense                | 2190 Credit card          |
| The credit card bill is paid                              | 2190 Credit card           | 1020 Bank                 |
| Computer kept for several years                           | 1520 Computers             | 1020 Bank                 |
| Bank fees                                                 | 6940 Bank charges          | 1020 Bank                 |
| Interest received                                         | 1020 Bank                  | 6950 Interest income      |
| Transfer between two bank accounts                        | the receiving bank account | the sending bank account  |
| Sole proprietorship: the owner takes money out            | 2850 Private account       | 1020 Bank                 |
| Sole proprietorship: the owner pays a business expense    | the expense                | 2850 Private account      |
| LLC or corporation: a shareholder pays a business expense | the expense                | 2560 Due to shareholder A |

Do not book these by hand, nullish books them itself:

- Invoices to clients and their payments: see [invoicing.md](invoicing.md).
- Salaries: see [payroll.md](payroll.md).
- The closing of a year: see [year-end.md](year-end.md).

If the user imports their bank statements, book what went through the bank by reconciling the movement, not with an entry by hand, or it ends up booked twice: see [bank-reconciliation.md](bank-reconciliation.md).

### Common confusions

- **Paying a debt is not an expense.** The expense was booked when the bill arrived. The payment only clears the debt.
- **A loan is not income**, and repaying it is not an expense. Only its interest is.
- **A transfer between own accounts** is neither income nor expense.
- **Private spending is not an expense** of the company, even when paid with its card.
- **Equipment that lasts** is an asset, and its cost is spread over the years as depreciation. Small purchases are usually booked directly as an expense. When it is not obvious, ask the user.

## Book an entry

1. **Find the period.** `list_periods`: the date must fall in an open one.
2. **Check it is not already booked.** `list_journal_entries` with the filters `validOnFrom`, `validOnTo`, and `accountId` or `reference`.
3. **Find the accounts.** `list_accounts`. The default accounts have an empty `name`, because the application translates their standard name: recognize them by their `code`, and note that `filters.search` only finds them by code.
   - Only book on accounts without sub-accounts, i.e. whose `id` is not the `parentId` of another one. The others are groups and are refused.
   - Look at how the same supplier or a similar expense was booked before, with `list_journal_entries`, and stay consistent.
   - If no account fits, suggest one to the user before creating it with `create_account`, in the right group and with the type of that group.
4. **Decide on VAT**, see below.
5. **Create it** with `create_journal_entry`:
   - `entry.validOn` is the date and `entry.reference` the number of the receipt or bill, if there is one.
   - Each posting has an `accountId`, a `currency`, and both `debit` and `credit`: one is the amount, the other zero.
   - Give a reference or at least one `description`, otherwise the entry is refused. A good description says who and what: "Papeterie Muster, printer paper".

For example, printer paper paid CHF 25.00 from the bank, without VAT:

```json
{
  "entry": {
    "validOn": { "__date__": "2026-03-12" },
    "reference": "R-1042"
  },
  "postings": [
    {
      "accountId": "<id of 6500>",
      "description": "Papeterie Muster, printer paper",
      "debit": { "__bigint__": "2500" },
      "credit": { "__bigint__": "0" },
      "currency": "CHF"
    },
    {
      "accountId": "<id of 1020>",
      "debit": { "__bigint__": "0" },
      "credit": { "__bigint__": "2500" },
      "currency": "CHF"
    }
  ]
}
```

### With VAT

Read the method of the year with `list_vat_methods` and the rates with `list_vat_rates`. No method for the period means no VAT: book the full amount without a `vatRateId`. [vat.md](vat.md) explains the methods.

**Never add the VAT postings yourself.** Set the `vatRateId` on the posting of the expense or the income only, never on the bank side, and nullish adds the VAT postings. The rate must be valid on the date of the entry.

| Case                              | Effective method                                 | Net rate method                                    |
| --------------------------------- | ------------------------------------------------ | -------------------------------------------------- |
| Purchase in Switzerland, with VAT | Full amount paid, with an input tax rate         | Full amount paid, no rate: the VAT is not deducted |
| Service bought from abroad        | Amount of the bill, with an acquisition tax rate | Same                                               |
| Sale without an invoice           | Full amount received, with a sales tax rate      | Full amount received, with the net rate            |

- Input tax rates come in two types: `input_tax_materials` for materials, goods and services (class 4), and `input_tax_investments` for investments and other operating expenses (class 1 and 6). Acquisition tax rates are split the same way.
- Only deduct the VAT shown on the receipt. No VAT on it, no rate: rent, insurance, bank fees and small suppliers often have none.
- One receipt with several rates needs one posting per rate.

For example, with the effective method, a purchase of CHF 110.00 including CHF 10.00 of VAT is sent as two postings: the expense debited 110.00 with the rate, the bank credited 110.00. nullish adds the two others: 10.00 debited on the input tax account and 10.00 credited on the expense, which leaves 100.00 as the cost.

### In a foreign currency

Set the `currency` of the posting and its `exchangeRate`: what one unit is worth in the base currency, e.g. `0.93` for 1 EUR = 0.93 CHF. In the base currency, leave it out or set it to 1.

If the bill was in euros and the bank account is in francs, book both postings in francs with the amount the bank charged. Otherwise ask the user for the rate, or take it from the bank document. Never use one from memory.

The entry must balance once converted. Book a remaining difference on the exchange gains or losses account: `list_system_accounts`, purposes `exchange_rate_gains` and `exchange_rate_losses`.

## Correct a mistake

Find the entry with `list_journal_summaries`: it also shows what an entry comes from, e.g. an invoice, a bank movement or a payslip.

- **Entry booked by hand, period open**: `update_journal_entry` or `delete_journal_entry`. An update replaces the whole entry: a posting left out is removed. Send back the postings to keep with their `id` and `version`, and leave out the ones nullish added for VAT (the `vatPostings` of the summary): they are calculated again.
- **Entry booked by an invoice, a bank movement, payroll or a closing**: it is locked. Correct it where it comes from, e.g. void the invoice.
- **Migrated entry**: it is locked. Book a new entry that reverses it, debit and credit swapped, then the right one.
- **Closed period**: nothing can change anymore. Explain it to the user: the correction goes in the current period, and a fiduciary should confirm how.
- **Closed VAT period**: nullish still accepts the change, but the declaration has probably been filed already. Ask the user before changing anything with VAT.

## Read the reports

Every report takes a `periodId`, from `list_periods`. The amounts are in the base currency.

| Question                                 | Tool                   |
| ---------------------------------------- | ---------------------- |
| What do we own and owe?                  | `get_balance_sheet`    |
| Did we make a profit? What did we spend? | `get_income_statement` |
| What makes up the balance of an account? | `get_account_ledger`   |
| All the accounts at once                 | `get_account_balances` |

- **Do not add up all the rows.** They contain the groups as well as their sub-accounts, so the same amount appears several times. For a total, take the row of the group (e.g. `6`), or add only the accounts without sub-accounts.
- **Signs.** A positive balance is the normal side of the account: debit for assets and expenses, credit for the others. A negative one is unusual, not always wrong: an overdrawn bank account is negative.
- **Result.** Income minus expenses. Use the `type` of each account, not its class: 69 and 8 contain both income and expenses.
- **Before the closing**, the balance sheet does not contain the result of the year yet: assets equal liabilities plus equity plus the result of the income statement.
- An account that is not in the report has no movement in that period, or a balance of zero.

## Check

After booking:

- The entry returned has the right date, accounts and amounts, and the VAT postings you expected.
- The balance of the bank account matches the bank statement, if the user has one.

Signs that something is wrong:

- The transitory accounts (1090, 1099) are not at zero: something is unfinished or unexplained.
- 2000 Trade payables is negative: a bill was paid but never booked.
- 1100 Trade receivables is negative: a payment was booked without its invoice.
- An expense is much higher or lower than in the previous months: booked twice, or missing.

## Ask the user

- The receipt is missing or unreadable, or does not say what was bought.
- It could be private, or partly private: phone, car, meals, home office.
- Two accounts would fit, and nothing similar was booked before.
- It could be an investment or an expense.
- Money went to or came from an owner or a shareholder: salary, dividend, loan and repayment are booked and taxed differently.
- Before deleting an entry, or changing several at once: list them first.

## Documentation

Pages for `get_docs_page`:

- `accounting/chart-of-accounts`: the accounts and the system accounts.
- `accounting/journal`: the journal, and what cannot be changed.
- `accounting/periods`: the periods and their closing.
- `accounting/vat`: the VAT methods and rates.
- `accounting/reports`: the reports.
