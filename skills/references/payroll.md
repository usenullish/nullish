# Payroll

How salaries work in Switzerland, how to set up the payroll in nullish, and how to generate, check, issue and pay the payslips of a month. The salary certificates and the yearly statements are in [year-end.md](year-end.md).

## The basics

An employee is not paid the amount of their contract. The employer deducts the employee's share of the social insurances, pays the rest to the employee, adds its own share, and pays both shares to the insurances.

| Term         | Meaning                                                                     |
| ------------ | --------------------------------------------------------------------------- |
| Gross        | The salary before the deductions                                            |
| To pay       | What the employee gets: the gross, minus the deductions, plus e.g. expenses |
| Payroll cost | What the company spends: the gross plus the employer's share                |

For example, with made-up figures: a gross of 5,000.00, 400.00 deducted and 450.00 paid by the employer. The employee gets 4,600.00, the insurances 850.00, and the company spends 5,450.00.

A GmbH or an AG pays its owner a salary like any other employee. A self-employed person has no salary and needs no payroll: what they take out is private, see [accounting.md](accounting.md). Private households that employ someone are not supported.

### The insurances

| Insurance                        | German, French        | In nullish                            | Paid by                          | Rate or amount from            |
| -------------------------------- | --------------------- | ------------------------------------- | -------------------------------- | ------------------------------ |
| Old-age, disability, income loss | AHV/IV/EO, AVS/AI/APG | `social_security`                     | Both, half each                  | The law, already in nullish    |
| Unemployment                     | ALV, AC               | `unemployment_insurance`              | Both, half each                  | The law, already in nullish    |
| Family allowances                | FAK, CAF              | `family_allowance`                    | Usually the employer             | The family compensation office |
| Accidents at work                | BU, AP                | `occupational_accident_insurance`     | The employer                     | The policy                     |
| Accidents outside work           | NBU, ANP              | `non_occupational_accident_insurance` | Usually the employee             | The policy                     |
| Supplementary accident           | UVGZ, LAAC            | `supplementary_accident_insurance`    | Depends on the policy            | The policy                     |
| Sickness daily allowance         | KTG, IJM              | `sickness_insurance`                  | Usually both                     | The policy                     |
| Pension fund                     | BVG, LPP              | `occupational_pension`                | Both, the employer at least half | The pension fund, per person   |

The compensation office also charges the employer admin costs, on the AHV/IV/EO contributions.

Never use a rate, a maximum or an exemption from memory. `list_contribution_rate_summaries` returns those of the organization, the ones set by law included.

### How nullish thinks

- **A payslip is generated from the employee's record**: their wages, their insurances, their employment. Nothing is typed on a payslip, except a correction of a contribution. To add a bonus, add it to the wages of the employee, then generate.
- **A batch** is one calendar month with its payslips. It goes from `draft` to `issued`, then `paid`.
- **Every month counts 30 days.** Someone who starts or leaves during a month is paid for their part of the 30 days.
- **Maximums and exemptions are checked over the year**, on the issued payslips only. That is why the months are issued in order.

## Set up the payroll

Do it once. Ask for the insurance policies, the letter of the compensation office, the pension fund certificates and the employment contracts. Take every figure from them.

If salaries were already paid this year with another software, set everything up from 1 January and read [migrations.md](migrations.md) before generating anything.

### 1. The rates

`list_contribution_rate_summaries` shows what is there. Add what is missing with `create_organization_contribution_rate`:

```json
{
  "contribution": "sickness_insurance",
  "payer": "employee_and_employer",
  "rate": 0.5,
  "startOn": { "__date__": "2026-01-01" }
}
```

- `rate` is a percentage of the salary: `0.5` is 0.5 %. It is a plain number, not an amount.
- With `employee_and_employer`, **each of them pays the rate entered**. A policy at 1 % in total, shared equally, is entered as `0.5`. If the shares differ, create one rate for each.
- `legalSex`: when the insurer has a rate for women and one for men, create both.
- `annualMinSalary` and `annualMaxSalary`: the part of the salary that is insured. **For both accident insurances, set `annualMaxSalary`** to the one of the current unemployment insurance rate. nullish does not add it by itself.
- `code`: only to tell apart two contracts of the same insurance.

Then the admin costs, with `create_statutory_admin_cost_rate`. Here `rate` is a percentage of the AHV/IV/EO **contributions**, employee and employer together, not of the salary. If the letter says 2 % of the contributions, enter `2`.

### 2. The working schedule

`create_working_schedule` with the weekly hours of a full-time job, e.g. `42`. An employment needs one.

### 3. Each employee

1. `create_employee`: name, birth date, legal sex, nationality, civil status, address, and the AHV number (`socialInsuranceNumber`) if known. It can wait, but the salary certificate needs it. The birth date and the legal sex decide which contributions are owed: never guess them.
2. `create_employee_bank_relation`: the account the salary is paid to.
3. `create_employment`: the start date, the working schedule and the activity rate. `workingTime` is `steady`, with an `activityRate`, or `unsteady` for someone without fixed hours, without one.
4. `create_wage` for each thing they are paid. See below.
5. Their insurances. See below.

`statutoryContributionsExempt` is for someone who owes no AHV and ALV in Switzerland, e.g. insured abroad. It cannot change once there are payslips. Only set it when the user has a document that says so.

### 4. The insurances of each employee

AHV and ALV apply to everyone. **For all the others, nobody is insured by default**, and what is missing is simply not on the payslip, without any warning.

- **FAK, BU, NBU, KTG, UVGZ**: `update_insurances` insures several employments at once, each with the ID of one of the rates. For an insurance with a rate for women and one for men, either will do: nullish applies the right one.
- **BVG**: `create_individual_contribution_amount` with the amount given by the pension fund for that person, `monthly` or `yearly`. With `employee_and_employer`, each pays that amount. If the shares differ, create one for each.

Someone who works only a few hours a week for the company is only insured against accidents at work: BU, without NBU. The limit is on the page `payroll/insurances`.

Check with `list_insurance_summaries`, which shows the insurances of everyone.

## The wages

A wage is a wage type, a quantity, a unit price and how often it is paid:

```json
{
  "wageTypeId": "<id of 1000>",
  "recurrence": "monthly",
  "startOn": { "__date__": "2026-01-01" },
  "quantity": 1,
  "unitPrice": { "__bigint__": "500000" },
  "currency": "CHF"
}
```

| `recurrence` | Paid                                                                    | Dates                                                  |
| ------------ | ----------------------------------------------------------------------- | ------------------------------------------------------ |
| `monthly`    | On every payslip between its dates                                      | `endOn` only if it ends                                |
| `yearly`     | On the December payslip, or on the last one if the person leaves before | `startOn` is the start of the employment, not December |
| `one_time`   | Once, in full, on the payslip of that month                             | `endOn` equal to `startOn`                             |

### The wage type

The wage type decides whether the amount is added or deducted, which contributions are owed on it, on which account it is booked and where it goes on the salary certificate. Choosing the wrong one makes all of these wrong.

Find it with `list_wage_type_summaries`. The default ones have no `name`: search by `code`.

| Code | For                           | Paid                                                |
| ---- | ----------------------------- | --------------------------------------------------- |
| 1000 | Monthly salary                | `monthly`                                           |
| 1005 | Hourly wage                   | `one_time`: hours as quantity, hourly rate as price |
| 1160 | Holiday pay on an hourly wage | `one_time`, with the hourly wage                    |
| 1200 | 13th salary                   | `yearly`, with the full amount                      |
| 1201 | 13th salary on an hourly wage | `one_time`                                          |
| 1210 | Bonus                         | `one_time`                                          |
| 1001 | Salary correction, upwards    | `one_time`                                          |
| 3000 | Child allowances              | `monthly`: children as quantity                     |
| 3010 | Education allowances          | `monthly`                                           |
| 5060 | Withholding tax               | `monthly`, a positive amount: nullish deducts it    |
| 6000 | Travel expenses refunded      | `one_time`                                          |

Each wage type lists the recurrences it allows. Two cases to know:

- **Benefits in kind**, e.g. a company car used privately: they count for the contributions but are not paid out. They need two wages, the benefit (1910) and its deduction (5150) for the same amount. For free meals, 1900 and 5200.
- **Child allowances** need a decision of the family compensation office. Only pay what it approved.

### Withholding tax

nullish does not calculate it. It concerns many foreign employees without a settlement permit (C), and depends on the canton, the tariff and the salary. The user looks up the amount in the tariff of the canton, and it is added as a fixed amount with 5060. When the salary changes, the tax does too: ask for the new amount.

### Changes

| What happens             | Do                                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| Raise                    | `change_wage` with the date it starts. Never overwrite the old wage                            |
| New activity rate        | `change_position`, **and** `change_wage`: the salary does not follow the rate by itself        |
| New BVG amount           | `change_individual_contribution_amount`                                                        |
| New rate of an insurance | End the old one with `endOn`, create the new one from the next day. The employees stay insured |
| The person leaves        | `update_employment` with the last day, **before** generating the last payslip                  |
| The person comes back    | `create_employment` on the same employee                                                       |
| New bank account         | Set `disabledAt` on the old one, create the new one                                            |

When someone leaves, end the employment, not only the position: otherwise they are still paid. What is still owed to them, e.g. holidays not taken, is added as a wage dated on or before their last day.

A change is refused as long as a draft payslip covers its dates. Delete that draft with `delete_payslip`, make the change, then `add_missing_payslips`.

## A month

### 1. Before generating

- **The previous months are issued.** `list_batch_summaries` with the status `draft` and the year. If one is left, tell the user and finish it first.
- **Ask what changed this month**: hours worked, bonuses, expenses to refund, absences, people who start or leave, raises. Add it all to the wages and the employments.

### 2. Generate

1. `create_batch` with the first and the last day of the month.
2. `generate_payslips` with `exchangeRates: []`. If the status is `rejected`, it names the currencies that need a rate: ask the user for it and call again.
3. Follow it with `get_generate_payslips_job` until it is done.

### 3. Check

`list_payslip_summaries` for the gross and the amount to pay of each person, `list_payslip_line_contribution_summaries` for the detail of one payslip.

- **Everyone is there**, and nobody who left.
- **Compare with the previous month.** Each difference must have a reason: a raise, a bonus, a maximum reached.
- **The contributions are complete**: AHV, ALV, and every insurance of that person. A missing one usually means that they were never insured in it.
- **Someone who started or left during the month** is paid for the right number of days.
- **BVG is charged for the full month** even for someone who starts or leaves during it, or is not paid. Ask whether the pension fund does the same.
- **Nothing is negative** without a reason.

These are not errors:

| What you see                                    | Why                                                                          |
| ----------------------------------------------- | ---------------------------------------------------------------------------- |
| No AHV and ALV for a young person               | They start on 1 January after the 17th birthday                              |
| No AHV and ALV on a very small salary           | They are only owed above a yearly limit, unless the employee asks for it     |
| Suddenly high AHV and ALV on a small salary     | The limit was passed: this payslip catches up the earlier months             |
| Less AHV, no ALV for a retiree                  | Part of their salary is exempt from AHV, and ALV stops at the retirement age |
| ALV or accident insurance stops during the year | The yearly maximum is reached                                                |

An employee can give up the exemption of small salaries or of retirees, and in the arts and media the small salaries always owe contributions. Use `create_exemption_waiver`, before the first payslip of the year.

### 4. Correct a draft

- **Something about the pay or the insurances**: `delete_payslip`, correct the employee's record, `add_missing_payslips`. The other payslips do not change.
- **A single contribution of this month**, e.g. half of the BVG: change it on the payslip, with `update_payslip_individual_contribution_amount` for the BVG, `update_payslip_organization_contribution` for the other insurances, `update_payslip_statutory_contribution` for AHV and ALV. The employee's share and the employer's are two separate contributions. Do this last: it is lost when the draft is deleted.

### 5. Issue

Show the user a table with each person, the gross, the deductions and the amount to pay, with the totals. Once they agree, `issue_payslips`, then `get_issue_payslips_job` until it is done.

**It cannot be undone.** All the drafts of the month are issued and booked, on its last day, and no payslip can be added to it.

### 6. Pay

nullish does not send money: the user pays the salaries from their bank. Then record it one way or the other, never both:

- **From the bank statement**: reconcile each movement with its payslip. See [bank-reconciliation.md](bank-reconciliation.md).
- **By hand**: `pay_payslips` with the `payslipIds`, the `currency`, the date (`validOn`) and the `bankRelationId` of the account of the company. Follow it with `get_pay_payslips_job`.

Ask which of the two they use. If they import their bank statements, wait for the statement.

`generate_payslips_pdf` creates the PDFs. nullish does not send them to the employees.

## What is booked

Issuing a month creates one journal entry. In the default chart of accounts:

| Account                                     | Content                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| 5000 and others, according to the wage type | Salaries, bonuses, expenses                                                  |
| 5700, 5710, 5720, 5730, 5740                | The employer's share: AHV/ALV, FAK, BVG, accident, sickness                  |
| 2270, 2271, 2272, 2273, 2274                | Owed to the BVG, AHV/ALV, FAK, accident and sickness insurances, both shares |
| 2279                                        | Withholding tax owed                                                         |
| 1091                                        | Salaries still to pay. Back to zero once everyone is paid                    |

Never book a salary by hand in the journal as well.

**The bills of the insurances** are not new expenses: the cost was booked with the payslips. Book their payment on the account of the debt, e.g. the compensation office on 2271, and its part for the FAK on 2272. Many insurers send estimated bills and correct them after the year: a balance on these accounts during the year is normal, see [year-end.md](year-end.md).

Child allowances are paid in advance for the family compensation office, which usually deducts them from its bill. They are booked on 5700: book what it refunds on 5700 too, so that the allowances cost nothing.

## Correct an issued payslip

It can no longer change. Correct it with the next month:

- **Paid too little**: add the difference as a `one_time` wage, with 1001 Salary correction.
- **Paid too much**: a wage cannot be negative and 1001 only adds. It takes a wage type of kind `deduction` that counts in the gross salary, with the same contributions as the salary (`create_wage_type`). Ask the user first: taking money back needs the agreement of the employee.
- **A contribution was wrong or missing**: tell the user by how much, and suggest asking the insurance or a fiduciary how to settle it.

## Ask the user

- Anything missing in the documents: a birth date, a rate, an activity rate, a residence permit.
- Whether an employee is subject to withholding tax, and the amount.
- What to pay in case of sickness, accident, maternity or military service: it depends on the contract, the insurance and the daily allowances received.
- What is owed to someone who leaves.
- Before issuing, and before recording the payments.

Salaries are confidential. Only show those of the people the user asked about.

What the law or a contract requires, e.g. a minimum wage, a notice period or a duty to join a pension fund, is not in nullish. Say so and suggest a fiduciary or the insurance.

nullish is not certified by Swissdec and sends nothing to the authorities or the insurances: the user enters the figures in their portals.

## Documentation

Pages for `get_docs_page`:

- `payroll`: what the payroll covers.
- `payroll/setup`: setting it up.
- `payroll/employees`: employees, their pay and their employment, with examples.
- `payroll/insurances`: how each contribution is calculated.
- `payroll/wage-types`: the wage types.
- `payroll/payslips`: generating, correcting, finalizing and paying.
- `migration/payroll`: switching during the year.
