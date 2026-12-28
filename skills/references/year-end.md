# Year-end

How to finish a year in nullish: check the accounts, book what is missing, close the year, issue the salary certificates and prepare the yearly payroll statements. For debit and credit and choosing accounts, see [accounting.md](accounting.md).

## The basics

At the end of a fiscal year, the accounts have to show two things: what the company owns and owes on the last day, and what it earned and spent during that year. The first is the balance sheet, the second the income statement.

Two jobs come together, and they do not follow each other:

| Job         | What                                              | When                                                    |
| ----------- | ------------------------------------------------- | ------------------------------------------------------- |
| **Payroll** | Salary certificates, statements to the insurances | In January, for the calendar year                       |
| **Closing** | Check, adjust and close the accounts              | Once all the bills of the year are there, usually later |

Do not close the year in a hurry. **A closed year cannot be reopened**, and nothing in it can be booked, changed or deleted anymore. New entries can be booked in the next year while the old one is still open.

The final accounts are often prepared or checked by a fiduciary. Ask who does it before booking any adjustment: your job may be to prepare everything up to that point.

## Payroll

### 1. Finish the payslips

All the payslips of the year must be issued, December included: `list_batch_summaries` with the year and the status `draft`. See [payroll.md](payroll.md).

### 2. Salary certificates

Every employee needs one for their tax return, those who left during the year included.

1. **The AHV number.** `list_employees`: a certificate cannot be issued without it. Ask for the missing ones.
2. **What the payslips do not say.** Ask the user, for each employee:

   | Question                                                                                     | Field                      |
   | -------------------------------------------------------------------------------------------- | -------------------------- |
   | Is the way to work paid for, e.g. with a train pass or a company car?                        | Marker `free_transport`    |
   | Are there meals in a canteen or lunch vouchers?                                              | Marker `canteen_meals`     |
   | Has the canton approved the expense rules of the company, or are the standard ones followed? | Marker `standard_expenses` |
   | Other benefits that cannot be stated as an amount?                                           | `otherBenefits`            |
   | Any remark, e.g. approved expense rules?                                                     | `remarks`                  |

   `list_salary_certificate_summaries` shows what is already set for an employee. The markers are taken over from the previous year, the texts are not. Change them with `update_salary_certificate_attributes`: the markers sent replace the current ones, so send all of them.

3. **Issue them.** Show the user the list of employees and what will be on their certificates. Once they agree, `issue_salary_certificates` with the year, then `get_issue_salary_certificates_job` until it is done. **It cannot be undone**: neither the certificates nor the payslips of that year can change afterwards.
4. **Print them.** `generate_salary_certificates_pdf` needs the contact the tax office can call, with a phone number: `list_organization_contacts`, or `create_organization_contact` with the type `payroll`. nullish does not send the certificates: the user hands them out.

If one employee is not ready, none of those requested together is issued. Find out who: a missing AHV number, a draft payslip, or no payslip up to the end of the year or their last day.

### 3. Statements to the insurances

Each insurance asks how much was paid in salaries, to calculate its final bill. nullish gives the figures, the user enters them in the portal or the form of the insurance.

| For                                | Tool                                                            | Totals                                                                  |
| ---------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Compensation office: AHV, ALV, FAK | `get_salary_declaration`                                        | Salaries subject to AHV, to ALV up to the maximum, above it, and to FAK |
| Accident insurance                 | `get_insurance_declaration`, `accident_insurance`               | Per insurance, contract and sex, with the number of employees           |
| Supplementary accident insurance   | `get_insurance_declaration`, `supplementary_accident_insurance` | Same                                                                    |
| Sickness insurance                 | `get_insurance_declaration`, `sickness_insurance`               | Same                                                                    |

These are the **salaries**, not the contributions. The totals always cover the whole year, even when the lines are paginated. Someone who works after the retirement age can have two lines.

There is no statement for the pension fund: it usually asks for the expected salaries of the new year. The compensation office has a deadline at the end of January, see the page `payroll/year-end`.

Compare the total subject to AHV with the salaries of the income statement. They are rarely equal, but the difference must have a reason: expenses, child allowances and daily allowances are not subject to AHV.

## Closing the accounts

### 1. Check that everything is booked

Go through the accounts with `get_account_balances` and `get_account_ledger`. For each balance, ask: what is it, and is it still true on the last day of the year?

| Account                    | It should be                                                                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| Bank accounts              | The balance of the bank statement on that day. See [bank-reconciliation.md](bank-reconciliation.md) |
| 1090, 1099 Transitory      | Zero                                                                                                |
| 1091 Salaries to pay       | Zero, or the salaries of December paid in January                                                   |
| 1100 Trade receivables     | The invoices that were open on that day. See below                                                  |
| 2000 Trade payables        | The supplier bills not paid on that day                                                             |
| 2190 Credit card           | The last bill, paid in the new year                                                                 |
| 1170, 1171, 2200, 2203 VAT | What is still owed or to get back, once the last VAT period is settled. See [vat.md](vat.md)        |
| 2270 to 2274 Insurances    | What is still owed to each. See below                                                               |
| 2560 Shareholder           | What the company owes to its owner, confirmed by them                                               |
| 2400 Loans                 | The statement of the lender                                                                         |

- **An asset below zero, or a debt below zero**, is nearly always a mistake or a missing entry.
- **Compare each expense and income with the previous year.** A missing rent or a salary booked twice shows immediately.
- **Old open invoices.** `list_invoice_summaries` with `status: open`. An invoice that will never be paid should be written off: see [invoicing.md](invoicing.md). The user decides.

### 2. Book the adjustments

These entries put each cost and each income in the year it belongs to. Book them on the last day of the year.

| Case                                                                     | Debit                 | Credit               |
| ------------------------------------------------------------------------ | --------------------- | -------------------- |
| Paid in advance, e.g. an insurance paid in October for a year            | 1300 Prepaid expenses | the expense          |
| Used this year, bill not received yet, e.g. electricity or the fiduciary | the expense           | 2300 Unpaid expenses |
| Paid by a client in advance, for work of the next year                   | the income            | 2300 Unpaid expenses |
| Work done this year, invoiced next year                                  | 1300 Prepaid expenses | the income           |
| Depreciation, i.e. the yearly loss in value of equipment                 | 6800 Depreciation     | the asset, e.g. 1520 |
| Taxes on profit and capital expected for the year, LLC and corporation   | 8900 Direct taxes     | 2300 Unpaid expenses |

For example, an insurance of 1,200.00 paid on 1 October for twelve months: three months belong to this year, nine to the next. On 31 December, debit 1300 and credit the expense with 900.00.

**Reverse them in the new year.** On the first day of the next year, book each of the first four the other way around, so that the cost lands in the right year. Do not reverse the depreciation. The provision for taxes is cleared when the tax bill is paid.

- **No `vatRateId`** on these entries: the VAT belongs to the bill or the invoice, not to the adjustment. Use the amounts without VAT when the VAT is deducted.
- Small amounts, or those that come back the same every year, are usually left out. Ask from which amount it is worth it.
- **Depreciation, provisions and taxes are a decision**, with tax consequences and maximum rates. Never choose them: ask the user or their fiduciary for the amounts.
- **Stock and work in progress**: if the company has any, it must be counted on the last day. Ask.

### 3. The social insurances

During the year, the insurances usually send estimated bills. The final bill comes in the new year, and rarely matches.

Accounts 2270 to 2274 contain what was calculated on the payslips, minus what was paid. A credit balance is what is still owed, a debit balance what was paid in excess. Compare it with the final bill if it is already there. A small difference can go on the expense of that insurance (5700 to 5740). For a big one, compare the statement sent with the payslips first.

### 4. Close the VAT periods

All the VAT periods of the year must be filed and closed: see [vat.md](vat.md). Do it after the adjustments, not before.

### 5. Close the year

The conditions:

- The previous years are closed. Years are closed in order.
- Its VAT periods are closed.
- The next year exists and is open. If not, `create_period`: same length, starting the day after.

Then show the user the balance sheet and the income statement (`get_balance_sheet`, `get_income_statement`), with the profit or the loss. Say clearly that the year can never be reopened, and wait for their agreement. Suggest exporting the data first with `generate_organization_export`.

`close_period` has two modes:

| `mode`                        | Effect                                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `closing_entries`, by default | Books the result in the equity, on the last day, and the opening balances on the first day of the next year |
| `status_only`                 | Books nothing, only locks the year                                                                          |

Use `status_only` only when the closing entries already exist, e.g. a year migrated from another software: see [migrations.md](migrations.md). Otherwise, the next year starts without its opening balances, and it cannot be corrected by closing again.

Never book the closing or the opening entries by hand.

### 6. After the closing

- `get_balance_sheet` of the next year: the balances of the bank, the receivables and the debts are those of the last day of the old one.
- Book the reversals of the adjustments.
- **LLC and corporation**: the result is on the system account `annual_result`, 2979 by default: look it up with `list_system_accounts`. Once the owners have approved the accounts and decided what to do with the profit, book it: from that account to 2970 for what stays in the company, to 2950 for the legal reserve, and to a debt for a dividend. The user gives you the decision, with its amounts. A dividend is also subject to a withholding tax with short deadlines: suggest a fiduciary.
- **Sole proprietorship**: nothing to do. The private account, the contributions and the result are brought together on the capital, 2800.

## Something was forgotten after the closing

- **A bill of the old year arrives**: book it in the current year.
- **A mistake in the accounts**: the correction goes in the current year. Ask a fiduciary, above all when the tax return has been filed.
- **A mistake on an issued salary certificate**: nullish cannot change or replace it. Tell the user what is wrong and suggest asking a fiduciary how to correct it.

## Ask the user

- Who prepares the final accounts: them, or a fiduciary.
- Every depreciation, provision and tax amount.
- Which bills are still expected for the year.
- Which open invoices will not be paid.
- What is on the salary certificates besides the salaries.
- Before issuing certificates, closing a VAT period or closing the year.

The tax return, the annual report and its notes, and the obligation to have the accounts audited are not in nullish.

## Documentation

Pages for `get_docs_page`:

- `accounting/periods`: closing a year.
- `accounting/reports`: the balance sheet and the income statement.
- `payroll/year-end`: the salary certificates and the statements.
