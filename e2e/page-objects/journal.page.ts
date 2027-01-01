import { expect } from "@playwright/test";
import { PayslipsPage, toCents } from "./payslips.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

interface JournalPosting {
  account: string;
  debitInCents?: number;
  creditInCents?: number;
  exchangeRate?: number;
}

export interface JournalEntry {
  reference: string;
  postings: JournalPosting[];
}

const sortByContent = <T>(items: T[]): T[] =>
  items.toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

const toComparableEntries = (entries: JournalEntry[]) =>
  sortByContent(
    entries.map(({ reference, postings }) => ({
      reference,
      postings: sortByContent(
        postings.map(({ account, debitInCents = 0, creditInCents = 0, exchangeRate = 1 }) => ({
          account,
          debitInCents,
          creditInCents,
          exchangeRate,
        })),
      ),
    })),
  );

const toPostings = ([, , , debit = "", credit = "", , amount = ""]: string[]): JournalPosting[] => {
  const [debitCode = ""] = debit.trim().split(/\s/);
  const [creditCode = ""] = credit.trim().split(/\s/);
  const [value = "", rate] = amount.split("×");

  const amountInCents = toCents(value);
  const exchangeRate = Number(rate ?? 1);

  return [
    ...(debitCode === ""
      ? []
      : [{ account: debitCode, debitInCents: amountInCents, exchangeRate }]),
    ...(creditCode === ""
      ? []
      : [{ account: creditCode, creditInCents: amountInCents, exchangeRate }]),
  ];
};

const toEntries = (rows: string[][]): JournalEntry[] =>
  rows.reduce<JournalEntry[]>((entries, cells) => {
    const [number = "", , reference = ""] = cells;
    const postings = toPostings(cells);
    const current = entries.at(-1);

    if (number.trim() !== "" || current === undefined) {
      return [...entries, { reference: reference.trim().replace(/\s+/g, " "), postings }];
    }

    return [
      ...entries.slice(0, -1),
      { reference: current.reference, postings: [...current.postings, ...postings] },
    ];
  }, []);

export class JournalPage extends PayslipsPage {
  async openBankRelation(): Promise<void> {
    await this.page.goto(`${this.organizationPath}/banking`);

    await this.click(testIds.bankRelations.actions);
    await this.click(testIds.bankRelations.open);

    await expect(this.page.getByTestId(testIds.bankRelations.upload)).toBeVisible(TIMEOUT_AVERAGE);
  }

  async assertJournal({ entries }: { entries: JournalEntry[] }): Promise<void> {
    await this.page.goto(`${this.organizationPath}/accounting/journal`);

    await expect
      .poll(async () => {
        const postings = await this.page.getByTestId(testIds.journal.posting).all();

        const rows = await Promise.all(
          postings.map((posting) => posting.getByRole("cell").allInnerTexts()),
        );

        return toComparableEntries(toEntries(rows));
      }, TIMEOUT_AVERAGE)
      .toEqual(toComparableEntries(entries));
  }
}
