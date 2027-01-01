# Invoicing

How to bill clients in nullish: prepare an invoice, open it, print it, record its payment, and deal with the ones that go wrong. For debit and credit, see [accounting.md](accounting.md).

## The basics

### The life of an invoice

| Status          | Meaning                                    | What can be done                    |
| --------------- | ------------------------------------------ | ----------------------------------- |
| `draft`         | In preparation. Nothing is booked.         | Change, add or remove lines, delete |
| `open`          | Issued, booked and waiting for its payment | Record a payment, void, write off   |
| `paid`          | Fully paid                                 | Nothing                             |
| `uncollectible` | Written off: the client will not pay       | Nothing                             |
| `void`          | Cancelled, its booking is reversed         | Nothing                             |

Opening is the point of no return: the invoice gets its number and payment reference, is booked in the journal, and its dates, amounts and lines never change again.

### What nullish books

| Action    | Entry                                                                                                                              | Date                          |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Open      | Debit the trade receivables with the total, credit the income and the VAT                                                          | The issue date                |
| Pay       | Debit the bank, credit the trade receivables                                                                                       | The date of the payment       |
| Void      | The opening entry, reversed                                                                                                        | The date given, today without |
| Write off | What is still due moves from the trade receivables to the losses, minus its VAT when VAT is only due once paid (`received` method) | The date given, today without |

Never book any of these by hand. The income is earned when the invoice is issued, not when it is paid: the payment only clears the receivable.

### What a Swiss invoice contains

- The name and address of both the company and the client.
- The issue date, and the date or period of the service if it is different. nullish has no field for it: put it in the description of a line, e.g. "Consulting, March 2027".
- What was delivered: a description, a quantity and a price.
- With VAT: the VAT number of the company, the rate and the amount of the tax.
- The due date.

A company that is not registered for VAT must not charge any, nor mention it on its invoices.

## Create an invoice

### 1. Find the client

`list_clients` with `filters.search`. Search before creating, so that the client does not end up there twice.

If it does not exist, `create_client`. Only the name is required, but ask for the full address (street, postal code, city, country): it is printed on the invoice, and the QR-bill only names the payer when it is complete.

The client of an invoice cannot be changed afterwards.

### 2. Read the settings

`create_invoice` does not apply them, so read them and pass the values yourself:

1. Those of the client: `list_client_billing_settings`, at most one.
2. For what they leave empty, those of the organization: `list_billing_settings`.

| Setting           | Use                                                                         |
| ----------------- | --------------------------------------------------------------------------- |
| `paymentTermDays` | `dueOn` is the issue date plus these days                                   |
| `vatRateId`       | The VAT rate of the invoice                                                 |
| `incomeAccountId` | Client only. Without it, the revenue goes to the default income account     |
| `bankRelationId`  | The bank account printed on the invoice, and the one its payment arrives on |

### 3. Choose the VAT rate

One rate applies to the whole invoice. It must be valid on the issue date, and fit the method of the year (`list_vat_methods`):

| Case                               | Type of the rate                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| No VAT method for the year         | No `vatRateId`                                                                        |
| Effective method                   | `sales_tax_due`                                                                       |
| Net rate method                    | `net_rate_tax`                                                                        |
| Turnover without VAT, both methods | `non_taxable_turnover`, e.g. `ULA` for services to a client abroad, `CEX` for exports |

Lines with different rates need separate invoices. If the client is abroad or the service may be exempt, do not decide alone: ask the user. See [vat.md](vat.md).

### 4. Create the draft

`create_invoice` with `clientId`, `issueOn`, `dueOn`, `currency` and the settings above. `issueOn` must be in an open period.

In a foreign currency, add the `exchangeRate`: what one unit is worth in the base currency, e.g. `0.93` for 1 EUR = 0.93 CHF. Ask the user for it, never use one from memory.

### 5. Add the lines

`create_invoice_line`, one call per line, in the order they should appear:

- `unitPrice` is **without VAT**, in the smallest unit of the currency: 150.00 is `{ "__bigint__": "15000" }`. nullish adds the VAT on top.
- `quantity` is a plain number with up to 3 decimals: `7.5` for seven and a half hours.
- `type` is `item`, or `discount` for an amount taken off the total. The price of a discount is positive, nullish subtracts it. For a discount in percent, calculate the amount.

If the user gives a price including VAT, or does not say, ask. With a price including VAT, the price without it is `price × 100 / (100 + rate)`: check that the total comes out right, it can differ by a cent.

A line cannot be updated: delete it with `delete_invoice_line` and create it again.

For example, 7.5 hours at CHF 150.00:

```json
{
  "type": "item",
  "description": "Consulting, March 2027",
  "quantity": 7.5,
  "unitPrice": { "__bigint__": "15000" }
}
```

### Or copy one

For the same thing as last time, `copy_invoice` creates a new draft with the same lines, for the same client or another, and applies the current settings itself. Check the descriptions, which often name a month, and the exchange rate.

## Check and open

1. Read the result with `get_invoice_summary` and `list_invoice_line_summaries`: subtotal, VAT and total.
2. Show the user the client, the dates, the lines, the VAT and the total. To see the document, print the draft: it carries a "Draft" watermark.
3. Wait for their agreement, then `open_invoice`.

"Create an invoice" means a draft. Only open it if the user asks for it.

## Print

1. `list_document_templates` and `list_template_contents`: a content is a template in one language. Take the language of the client.
2. `generate_invoice_pdf` with the `template`: `{ "type": "custom", "id": "<id of the content>" }`, or `{ "type": "default", "language": "…" }` if the organization has none. Pass the `bankRelationId` for the QR-bill.
3. Follow `get_invoice_pdf_job` until its status is `completed`.

The QR-bill is only printed on an open invoice, in CHF or EUR, with a bank account.

The MCP tools do not return the file. The user downloads it in nullish, or you do with the REST API: `GET /billing/invoices/{invoiceId}/pdf/documents/{documentId}/download`, with the `documentId` of the job.

nullish does not send the invoice: the user does.

## Record a payment

**If the user imports their bank statements, do not use `pay_invoice`**: reconcile the bank movement with the invoice instead, or the payment ends up booked twice. See [bank-reconciliation.md](bank-reconciliation.md).

Otherwise, `pay_invoice` with:

- `amount`: what was really received, in the smallest unit. Compare it with `balance.remaining` of `get_invoice_summary`.
- `currency`: the one of the invoice, no other is accepted.
- `exchangeRate`: in a foreign currency, the rate on the day of the payment. If the bank converted the money, it is the amount credited divided by the amount of the invoice. nullish books the gain or loss.
- `validOn`: the day the money arrived, not today's date. With `null`, it is booked today.
- `bankRelationId`: the bank account it arrived on (`list_bank_relations`).

| Amount received | What happens                                                                       |
| --------------- | ---------------------------------------------------------------------------------- |
| Less than due   | The invoice stays `open` with the rest                                             |
| All of it       | It becomes `paid`                                                                  |
| More than due   | It becomes `paid`, and the excess is booked as a debt to the client: tell the user |

A payment cannot be undone. Check the invoice, the amount and the date with the user first.

## When things go wrong

| Problem                                  | What to do                                                                    |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| Mistake in a draft                       | `update_invoice`, or delete and create the line again                         |
| Draft not needed                         | `delete_invoice`                                                              |
| Mistake in an open invoice, nothing paid | `void_invoice`, then `copy_invoice`, correct the new draft and open it        |
| Mistake in an invoice paid, even partly  | It cannot be voided. Ask the user, and suggest a fiduciary for the correction |
| The client will never pay                | `write_off_invoice`: what is still due becomes a loss                         |
| The client is only late                  | Nothing to book. Suggest a reminder, do not write off                         |

- Voiding says the invoice should never have existed. Writing off says it was right, but the client will not pay. They are not interchangeable: the loss stays in the accounting.
- Both are final. Always ask before.
- If the invoice was already sent, the user must tell the client that it is cancelled.

## Answer questions about invoices

`list_invoice_summaries` returns the invoices with their amounts and the name of the client. It filters by `status`, `clientId` and issue date.

- **Who still owes us money?** Status `open`, and add up `balance.remaining`, one total per currency.
- **What is overdue?** Status `open` with a `dueOn` before today. There is no filter for it: sort by `dueOn` and compare the dates.
- **How much did we sell?** Use the income statement, not the invoices: see [accounting.md](accounting.md). It leaves out the drafts and the VAT owed, and contains the sales without an invoice.

Read all the pages before giving a total. Invoice numbers count up per client, so two clients can both have an invoice 3: always name the client with the number.

## Ask the user

- Whether a price includes VAT.
- Which client, if several have a similar name.
- The VAT rate, if the client is abroad or the service may be exempt.
- The exchange rate.
- Before opening, recording a payment, voiding or writing off.

## Documentation

Pages for `get_docs_page`:

- `billing/invoices`: invoices, from draft to paid.
- `billing/clients`: clients, contacts and their billing settings.
- `banking/bank-accounts`: bank accounts and the QR-IBAN.
- `accounting/vat`: the VAT rates.
