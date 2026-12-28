# Bank reconciliation

How to turn the movements of a bank statement into bookings in nullish. For debit and credit, choosing accounts and VAT, see [accounting.md](accounting.md).

## The basics

The bank keeps its own list of everything that moved on the account. The accounting keeps another. Reconciling means going through the movements of the bank one by one and making sure each is in the accounting exactly once, for the right reason.

Three different things have similar names:

| In nullish     | What it is                                                             | Tools                 |
| -------------- | ---------------------------------------------------------------------- | --------------------- |
| Bank account   | The account at the bank, with its IBAN. "Bank relation" in the tools   | `list_bank_relations` |
| Ledger account | The account of the chart of accounts it is booked on, e.g. `1020 Bank` | `list_accounts`       |
| Movement       | A line of the bank statement                                           | `list_bank_movements` |

A movement is `unreconciled` once imported, then `reconciled` when it is booked, or `ignored` when it is set aside without booking anything. **Neither can be undone.**

A positive amount is money that came in, a negative one money that left.

## The steps

### 1. Import the statement

nullish reads camt.053 files, the XML format of Swiss banks. The MCP tools cannot import them: the user does it in nullish, on the bank account, with **Upload bank file**.

With the REST API, send the file as form data in the field `file`:

- `POST /banking/relations/{bankRelationId}/statements/preview` shows what it contains, without importing anything.
- `POST /banking/relations/{bankRelationId}/statements/import` imports it.

Importing overlapping statements is safe: known movements are skipped.

### 2. List what is left

1. `list_bank_relation_summaries`: the bank accounts, and how many movements are left on each.
2. `list_bank_movement_summaries` with the filter `status: unreconciled`: the movements, each with a `suggestion`. Sort by `bookedOn`, oldest first.

### 3. Identify each movement

Read the name of the counterparty, the `communication` (written by the payer), the `description` (written by the bank) and the amount. Then go through these questions in order:

1. **Is it already booked?** Look for the same amount around the same date on the ledger account of the bank, with `get_account_ledger`. If it is there, ignore the movement.
2. **Is there a suggestion?** See the table below.
3. **Money in: does it pay an invoice without its reference?** Compare the amount and the name with the open invoices: `list_invoice_summaries` with `status: open`.
4. **Money out: does it pay a salary?** Compare with the issued payslips. See [payroll.md](payroll.md).
5. **Does it pay a debt already booked**, e.g. a supplier bill, the VAT, the social insurances, or a credit card bill? Then book it on the account of that debt, not on an expense.
6. **Anything else** is booked on the account of what it is: an expense, an income, a transfer.

| Suggestion             | Meaning                                           | What to do                                            |
| ---------------------- | ------------------------------------------------- | ----------------------------------------------------- |
| Invoice, status `open` | The payment carries the reference of that invoice | Reconcile with the invoice                            |
| Invoice, status `paid` | The payment was probably recorded by hand already | If so, ignore. If the client paid twice, ask the user |
| Payslip                | The amount and the IBAN of the employee match     | Reconcile with the payslip                            |
| None                   | nullish cannot tell                               | Continue with the questions above                     |

A suggestion is a good sign, not a proof. An invoice of 500.00 paid 480.00 is possible, but worth telling the user.

### 4. Book it

`reconcile_bank_movement` books the movement on the day the bank booked it, with one of three types:

| `type`    | Pass                                               | Effect                                                                                                        |
| --------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `invoice` | `invoiceId`                                        | Records the payment. A smaller amount leaves the invoice open, a larger one is booked as a debt to the client |
| `payslip` | `payslipId`                                        | Pays the payslip. The amount must be exactly the amount to pay                                                |
| `account` | `accountId`, `description`, and `vatRateId` if any | Books the movement between the bank and that account                                                          |

- `type: invoice` works with any open invoice, even when the payment had no reference.
- For `type: account`, pass the account of the other side only. nullish adds the bank, and decides on debit and credit from the sign of the amount.
- Write a `description` a person understands: "Hosting Muster AG, March", not the raw text of the bank.
- For VAT, pass the rate only: the VAT is taken out of the amount for a purchase in Switzerland. See the VAT part of [accounting.md](accounting.md), and ask for the receipt when it is not clear whether it contains VAT.

For example, a subscription:

```json
{
  "type": "account",
  "accountId": "<id of 6570>",
  "description": "Hosting Muster AG, March",
  "vatRateId": "<id of the input tax rate>"
}
```

To choose an account, look at how the same counterparty was booked before: `list_journal_entries`, or the ledger of the account you have in mind.

## Common movements

The codes are those of the default chart of accounts.

| Movement                                 | Reconcile with                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------- |
| Client pays an invoice                   | The invoice                                                             |
| Supplier bill booked before              | 2000 Trade payables                                                     |
| Expense not booked before                | The account of the expense                                              |
| Fees of the bank                         | 6940 Bank charges                                                       |
| Interest received                        | 6950 Interest income                                                    |
| Credit card bill                         | 2190 Credit card, if its purchases are booked one by one. Otherwise ask |
| VAT paid to the tax administration       | 2200 VAT due                                                            |
| Social insurances                        | The account of the debt, 2270 to 2274, if the payroll is in nullish     |
| Withdrawal by the owner, sole proprietor | 2850 Private account                                                    |
| Refund from a supplier                   | The account of the original expense, with the same VAT rate             |
| Transfer to another own bank account     | See below                                                               |

### Transfers between own accounts

The transfer appears on both statements, and must not be booked twice:

- **Both accounts are imported in nullish**: reconcile both movements with 1090 Transfer account. Once both are booked, 1090 is back to zero.
- **Only one is**: reconcile its movement with the ledger account of the other.

## When reconciling is not possible

In these cases, record the payment by hand **and** ignore the movement. Do the first before the second: an ignored movement cannot be brought back.

| Case                                                | By hand                                                                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| One payment for several invoices                    | `pay_invoice` for each, with its own amount                                               |
| Invoice in another currency than the bank account   | `pay_invoice` in the currency of the invoice, with the rate: [invoicing.md](invoicing.md) |
| Movement in another currency than the base currency | `pay_invoice` or `create_journal_entry`, with the rate                                    |
| Movement to split over several accounts             | `create_journal_entry`: [accounting.md](accounting.md)                                    |
| Salary with a different amount than the payslip     | Nothing: ask the user, one of the two is wrong                                            |

Always use the date of the movement (`bookedOn`) and its bank account (`bankRelationId`, or its ledger account for a journal entry), so that the balance still matches the bank.

## Correct a mistake

The entry of a reconciled movement is locked.

- **Booked on the wrong account**: create an entry that moves the amount from the wrong account to the right one, on the same date and with the same VAT rate on both sides. The bank side was right, leave it alone.
- **Should have paid an invoice**: create an entry that reverses the booking, debit and credit swapped, then use `pay_invoice` with the date and the bank account of the movement.
- **Paid the wrong invoice**: it cannot be undone. Ask the user, and suggest a fiduciary for the correction.

## Check

- No movement is left `unreconciled`, or the user knows which ones and why.
- **The balances match.** Compare the `balance` of `list_bank_relation_summaries`, what the bank says on that date, with the balance of its ledger account on the same date (`get_account_ledger` with `validOnTo`). They must be equal once everything up to that date is booked.
- 1090 Transfer account is at zero.

If the balances differ:

- The difference is the amount of a movement: it was booked twice, or ignored without being booked.
- It is there from the start: the opening balance is missing or wrong. See [migrations.md](migrations.md).
- Several bank accounts share the same ledger account: compare with the sum of their balances.

## Ask the user

Most movements are routine. Group them: show the user a list with the date, the amount, the counterparty and what you intend to do, and have them confirm it once, instead of asking for each.

Ask separately about:

- A movement whose reason you cannot tell.
- A payment that could be private.
- Money from or to an owner, a shareholder or a related company.
- An invoice paid twice, or with a different amount.
- A large or unusual purchase, which could be an investment.
- Every movement you want to ignore: say why.

## Documentation

Pages for `get_docs_page`:

- `banking/import-statements`: the camt.053 files, and why an import fails.
- `banking/reconciliation`: reconciling in nullish.
- `banking/bank-accounts`: the bank accounts and their ledger account.
