# VAT

How Swiss VAT works, how to set it up in nullish, and how to prepare and check a declaration. How to book an entry with VAT is in [accounting.md](accounting.md), the VAT of an invoice in [invoicing.md](invoicing.md).

VAT is `MWST` in German, `TVA` in French and `IVA` in Italian. The tax administration is the `ESTV`, `AFC` in French and Italian.

## The basics

A company registered for VAT adds the tax to its prices and collects it for the state. It is never its own money: the tax on a sale is a debt until it is paid to the tax administration.

A company that is not registered charges no VAT, declares none, and books the full amount of its purchases as their cost. Whether a company has to register depends on its turnover and its activity: that is a question for a fiduciary or the tax administration.

### Two methods, decided separately

**How much is owed**, `paymentMethod`:

|                      | `effective`                                          | `net_rate`                                                  |
| -------------------- | ---------------------------------------------------- | ----------------------------------------------------------- |
| Owed                 | The VAT of the sales, minus the VAT of the purchases | A share of the turnover, VAT included                       |
| VAT of the purchases | Deducted: the input tax                              | Not deducted: the net rate takes it into account            |
| Rate on the invoice  | The normal rate                                      | The normal rate too. The client does not see the difference |
| VAT periods          | Quarters                                             | Half-years                                                  |

The net rate is granted by the tax administration, according to the activity. It is not the rate shown on the invoice.

**When it is owed**, `remunerationMethod`:

- `agreed`: when the invoice is issued, paid or not.
- `received`: when the client pays.

Both are on the letter of the tax administration. Never deduce or choose them: ask the user. Changing them needs its agreement, and nullish refuses to change those of a year once an invoice or an entry of that year uses VAT.

### Purchases from abroad

- **Services**: a foreign supplier charges no Swiss VAT, so the company may owe it itself. This is the acquisition tax (`Bezugsteuer`, `impôt sur les acquisitions`), and typically concerns software, hosting or advertising bought abroad. With the effective method it is owed and deducted at once. With the net rate method it is a real cost. A foreign supplier that shows Swiss VAT and a Swiss VAT number on its bill is treated as a Swiss one.
- **Goods**: the VAT is charged by the customs, on their own document. This is the import tax.

## The rates in nullish

`list_vat_rates` returns the rates of the organization, with their `code`, `type`, `rate` and dates. Choose by type and date, and never use a rate from memory.

| Type                                                       | For                                              | Method    | Declared in                            |
| ---------------------------------------------------------- | ------------------------------------------------ | --------- | -------------------------------------- |
| `sales_tax_due`                                            | Sales                                            | Effective | 303, 313 or 343, according to the rate |
| `net_rate_tax`                                             | Sales                                            | Net rate  | 323, 333 for a second rate             |
| `non_taxable_turnover`                                     | Sales without VAT, e.g. exports, services abroad | Both      | The `declarationBox` of the rate       |
| `non_consideration`                                        | Donations, dividends, damages received           | Both      | 910                                    |
| `input_tax_materials`, `input_tax_investments`             | Purchases in Switzerland                         | Effective | 400, 405                               |
| `import_tax_materials`, `import_tax_investments`           | VAT charged by the customs                       | Effective | 400, 405                               |
| `acquisition_tax_materials`, `acquisition_tax_investments` | Services from abroad                             | Both      | 383, plus 400 or 405 when deducted     |

`materials` is for materials, goods and services bought to be resold or used up (class 4), `investments` for investments and other operating expenses (class 1 and 6).

**Import tax** is booked differently from the others. The posting is the tax itself, not the purchase: debit the input tax account (1170 for materials, 1171 for investments) with the import tax rate, credit the bank or the supplier. nullish adds no other posting.

## Set up VAT

Only once the user has confirmed that the company is registered, with its letter at hand:

1. `list_vat_settings`: is VAT already set up? If not, `create_vat_setting` with the VAT number.
2. `create_vat_method` for the fiscal year (`periodId` from `list_periods`) with both methods. nullish then creates the VAT periods and the usual rates. A new year takes over the methods of the previous one.
3. With the net rate method, `create_vat_rate` of type `net_rate_tax` with the `rate` shown on the invoices and the `netRate` granted. Without it, no sale can be booked with VAT.

When a rate changes, create a new one with its `startOn`, and set the `endOn` of the old one. Do not overwrite it: past entries depend on it.

## Prepare a declaration

### 1. Finish the bookings of the period

- Everything from the bank is reconciled: [bank-reconciliation.md](bank-reconciliation.md).
- Every invoice of the period is opened. A draft is not declared.
- The supplier bills and the receipts are booked, with their rate for the effective method.

### 2. Generate it

`list_vat_periods`, then `get_vat_declaration` with the `vatPeriodId`. It reads the bookings each time and stores nothing, so it can be generated again after a correction. It only works with CHF as the base currency.

| Box                     | Content                                                                             |
| ----------------------- | ----------------------------------------------------------------------------------- |
| 200                     | Total turnover. Without VAT for the effective method, VAT included for the net rate |
| 220, 221, 225, 230, 280 | The part of 200 that is not taxed, by reason                                        |
| 235                     | Reductions. nullish only counts the invoices written off with the `agreed` method   |
| 289, 299                | Total of the deductions, and the taxable turnover: 200 − 289                        |
| 303, 323                | For each rate, the turnover (`taxableBase`) and the tax (`taxAmount`)               |
| 383                     | Acquisition tax                                                                     |
| 302, 322, 382           | The same as the three above, at the rates from before 2024                          |
| 399                     | Total tax owed                                                                      |
| 400, 405                | Input tax: materials and services, investments and other expenses. Effective only   |
| 479                     | Total deducted from the tax owed                                                    |
| 500                     | To pay                                                                              |
| 510                     | In favor of the company, when more was deducted than owed                           |
| 910                     | Donations, dividends, damages                                                       |

- `box303` contains every sales rate: enter the standard rate in 303, the reduced one in 313 and the accommodation one in 343. In the same way, a second net rate of `box323` goes in 333.
- **The `rate` in these boxes is not an amount.** It has 3 decimals: `{ "__bigint__": "6200" }` is 6.2 %.

### 3. Add what nullish does not calculate

Boxes 205, 410, 420 and 900 are missing from the result, and 415, 470 and 471 are always zero. 235 leaves out discounts and rebates. Ask the user whether one of these applies:

| Box      | Question                                                                                  |
| -------- | ----------------------------------------------------------------------------------------- |
| 205      | Do you charge VAT by choice on services that are exempt from it?                          |
| 235      | Did you grant discounts, or refund clients, outside of the invoices?                      |
| 410      | Can you deduct input tax later, on something that was not deductible before?              |
| 415      | Do you use something both for the company and privately, or for services exempt from VAT? |
| 420, 900 | Did you receive subsidies?                                                                |
| 470, 471 | Net rate only: do you have a tax credit from form 1050, 1055 or 1056, e.g. for exports?   |

If the answer is yes, the total to pay changes as well. Leave the amount to the user or their fiduciary.

### 4. Check it

- **Turnover.** Compare 200 with the sales of the same dates. The income statement covers the whole year, so use the ledger of each income account with `validOnFrom` and `validOnTo`. With `received`, the difference is the invoices not paid yet, or paid from an earlier period.
- **Income without a rate.** An income booked without a `vatRateId` is not declared at all. Look through the entries of the income accounts of the period (`list_journal_entries`): each sale needs a rate, even one without VAT. The postings nullish adds for VAT carry none, that is normal.
- **Input tax**, effective method. 400 plus 405 should match the movements of 1170 and 1171 over the period. A posting made there by hand without a rate is not declared.
- **Purchases from abroad.** Look for foreign suppliers booked without an acquisition tax rate.
- **The previous period.** Compare the figures. Explain a big difference before filing.

Correct what is wrong in the entries, never in the figures of the declaration, then generate it again.

### 5. File it

nullish does not send the declaration. The user copies the figures into the ePortal of the tax administration. Give them the boxes in order, with the amounts in francs, and leave out those at zero.

### 6. Close the VAT period

Once the user confirms that it is filed, `update_vat_period` with the status `closed`. **It cannot be undone.** All the VAT periods of a year must be closed before the year itself.

Closing it does not lock its entries: from then on, do not change an entry of that period that has VAT.

## Book the VAT that is paid

The accounts, in the default chart of accounts:

| Account    | Content                                                      |
| ---------- | ------------------------------------------------------------ |
| 1170, 1171 | Input tax to deduct                                          |
| 2200       | VAT owed on the sales                                        |
| 2202       | VAT of the invoices not paid yet, with the `received` method |
| 2203       | Acquisition tax owed                                         |

At the end of the period, bring everything together on 2200, on its last day and **without any `vatRateId`**, so that it does not change the declaration:

| Debit                                        | Credit                                          |
| -------------------------------------------- | ----------------------------------------------- |
| 2203, with the acquisition tax of the period | 2200                                            |
| 2200                                         | 1170 and 1171, with the input tax of the period |

With the net rate method, only the first line is needed. Leave 2202 alone: it is not owed yet.

What remains on 2200 for the period is the amount of box 500. A difference of a few cents is rounding: book it on the rounding differences account. A bigger one means that something is booked and not declared, or the other way around: find it.

When the payment leaves the bank, reconcile it with 2200. A refund is the same, the other way around.

Show the user these entries before booking them: they, or their fiduciary, may do it differently.

## Correct a filed declaration

Do not change the entries of the period. The user declares the difference to the tax administration, which has its own procedure and deadlines for corrections. Say what is wrong and by how much, and suggest a fiduciary.

## Ask the user

- Whether the company is registered, its methods, and its net rate.
- Whether a sale is taxed, when it is abroad, exempt or unusual.
- Whether the client or the supplier is in Switzerland, when the document does not say.
- Whether something is also used privately.
- Before closing a VAT period.

When the answer is a judgment about the law, e.g. whether an activity is exempt, say so and suggest a fiduciary or the tax administration.

## Documentation

Pages for `get_docs_page`:

- `accounting/vat`: methods, rates, periods and the declaration.
- `accounting/journal`: booking an entry with VAT.
- `billing/invoices`: the VAT of an invoice.
