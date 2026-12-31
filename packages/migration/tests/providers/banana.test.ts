import { assertNonNullish } from "@usenullish/nullish-common";
import { AccountType, ClientType } from "@usenullish/nullish-schema/db";
import { describe, expect, test } from "bun:test";
import { BANANA_GROUPS_MAX_DEPTH } from "../../src/_constants";
import { Banana } from "../../src/providers/banana";

const ACCOUNTS_COLUMNS = ["Section", "Group", "Account", "Description", "BClass", "Gr", "Opening"];

const encodeLines = (lines: unknown[]): Uint8Array =>
  new TextEncoder().encode(lines.map((line) => JSON.stringify(line)).join("\r\n"));

const accountsFile = (rows: unknown[][]): Uint8Array =>
  encodeLines([
    { jcsv: { version: "1.1", encoding: "UTF-8" } },
    { tableSemantics: { type: "meta" } },
    { columnNames: ["TableName", "ColumnName"] },
    ["Accounts", "Account"],
    { table: { name: "FileInfo", header: "Info fichier" } },
    { columnNames: ["IdXml", "ValueXml"] },
    ["BasicCurrency", "CHF"],
    ["OpeningDate", "2026-07-01"],
    { table: { name: "Accounts", header: "Comptes" } },
    { columns: ACCOUNTS_COLUMNS.map((name) => ({ name })) },
    { columnNames: ACCOUNTS_COLUMNS },
    ...rows.flatMap((row) => [{ rowStyle: 1 }, row]),
    { table: { name: "Transactions", header: "Ecritures" } },
    { columnNames: ["Date", "Amount"] },
    ["2025-01-05", 10],
  ]);

const prepareAccounts = async (rows: unknown[][]) => {
  const result = await Banana.create().prepareAccounts({ bytes: accountsFile(rows) });

  if (result.status === "error") {
    throw result.err;
  }

  return result.result;
};

const findAccount = async ({ rows, code }: { rows: unknown[][]; code: string }) => {
  const account = (await prepareAccounts(rows)).find((account) => account.code === code);

  assertNonNullish(account);

  return account;
};

const groupsChain = (levels: number): { Group: string; Gr: string }[] =>
  Array.from({ length: levels }, (_, i) => ({
    Group: `G${i}`,
    Gr: i < levels - 1 ? `G${i + 1}` : "",
  }));

describe("Banana", () => {
  test("books the balances of the expenses and income as well", () => {
    expect(Banana.create().getBalancesFilter()).toEqual({
      accountTypes: {
        [AccountType.ASSET]: "debit",
        [AccountType.LIABILITY]: "credit",
        [AccountType.EQUITY]: "credit",
        [AccountType.EXPENSE]: "debit",
        [AccountType.INCOME]: "credit",
        [AccountType.CLOSING]: null,
      },
    });
  });

  describe("prepareAccounts", () => {
    test("maps the base classes to the account types", async () => {
      const accounts = await prepareAccounts([
        ["", "", "1020", "Bank", "1", "", 100],
        ["", "", "2000", "Creditors", "2", "", 0],
        ["", "", "2800", "Capital", "2", "", -100],
        ["", "", "2970", "Retained earnings", "2", "", 0],
        ["", "", "6500", "Office", "3", "", 0],
        ["", "", "3000", "Sales", "4", "", 0],
      ]);

      expect(accounts.map(({ code, type }) => ({ code, type }))).toEqual([
        { code: "1020", type: AccountType.ASSET },
        { code: "2000", type: AccountType.LIABILITY },
        { code: "2800", type: AccountType.EQUITY },
        { code: "2970", type: AccountType.EQUITY },
        { code: "6500", type: AccountType.EXPENSE },
        { code: "3000", type: AccountType.INCOME },
      ]);
    });

    test("imports the numeric groups as parent accounts", async () => {
      const accounts = await prepareAccounts([
        ["", "", "1020", "Bank ", "1", "100", 0],
        ["", "100", "", "Cash and banks", "", "10", 0],
        ["", "10", "", "Current assets", "", "1", 0],
        ["", "1", "", "Total assets", "", "00", 0],
        ["", "00", "", "Difference", "", "", 0],
      ]);

      expect(accounts).toEqual([
        { code: "1020", name: "Bank", parentCode: "100", type: AccountType.ASSET },
        { code: "100", name: "Cash and banks", parentCode: "10", type: AccountType.ASSET },
        { code: "10", name: "Current assets", parentCode: "1", type: AccountType.ASSET },
        { code: "1", name: "Total assets", parentCode: undefined, type: AccountType.ASSET },
      ]);
    });

    test("skips the groups with letters to find the parent", async () => {
      const { parentCode } = await findAccount({
        rows: [
          ["", "", "110001", "Client A", "1", "CLI", 0],
          ["", "CLI", "", "Total clients", "", "110A", 0],
          ["", "110A", "", "Clients", "", "110", 0],
          ["", "110", "", "Receivables", "", "", 0],
        ],
        code: "110001",
      });

      expect(parentCode).toBe("110");
    });

    test("does not link an account to a group of another class", async () => {
      const { parentCode } = await findAccount({
        rows: [
          ["", "3", "", "Net revenue", "", "E1", 0],
          ["", "E1", "", "Result", "", "2979", 0],
          ["", "2979", "", "Profit of the year", "", "", 0],
        ],
        code: "3",
      });

      expect(parentCode).toBeUndefined();
    });

    test("does not loop on groups that refer to each other", async () => {
      const { parentCode } = await findAccount({
        rows: [
          ["", "", "1020", "Bank", "1", "A", 0],
          ["", "A", "", "Group A", "", "B", 0],
          ["", "B", "", "Group B", "", "A", 0],
        ],
        code: "1020",
      });

      expect(parentCode).toBeUndefined();
    });

    test("reads groups with as many levels as the maximum", async () => {
      const accounts = await prepareAccounts([
        ["", "", "1020", "Bank", "1", "G0", 0],
        ...groupsChain(BANANA_GROUPS_MAX_DEPTH).map(({ Group, Gr }) => [
          "",
          Group,
          "",
          "",
          "",
          Gr,
          0,
        ]),
      ]);

      expect(accounts).toHaveLength(1);
    });

    test("returns an error when the groups have more levels than the maximum", async () => {
      await expect(
        prepareAccounts([
          ["", "", "1020", "Bank", "1", "G0", 0],
          ...groupsChain(BANANA_GROUPS_MAX_DEPTH + 1).map(({ Group, Gr }) => [
            "",
            Group,
            "",
            "",
            "",
            Gr,
            0,
          ]),
        ]),
      ).rejects.toThrow("The groups have more than 50 levels.");
    });

    test("ignores sections, empty rows, cost centers and off-balance accounts", async () => {
      const accounts = await prepareAccounts([
        ["*", "", "", "BALANCE SHEET", "", "", 0],
        ["", "", "", "", "", "", 0],
        ["", "", ".EMB", "Packaging", "", "ST", 0],
        ["", "ST", "", "Total stock", "", "", 0],
        ["", "", "9500", "Guarantees", "5", "", 0],
        ["", "", "1020", "", "1", "", 0],
      ]);

      expect(accounts).toEqual([
        { code: "1020", name: undefined, parentCode: undefined, type: AccountType.ASSET },
      ]);
    });

    test("ignores comments and empty lines", async () => {
      const bytes = new TextEncoder().encode(
        [
          "// exported by a test",
          "",
          JSON.stringify({ table: { name: "Accounts" } }),
          JSON.stringify({ columnNames: ACCOUNTS_COLUMNS }),
          "// a comment between the rows",
          JSON.stringify(["", "", "1020", "Bank", "1", "", 0]),
          "",
        ].join("\n"),
      );

      const result = await Banana.create().prepareAccounts({ bytes });

      expect(result).toEqual({
        status: "success",
        result: [{ code: "1020", name: "Bank", parentCode: undefined, type: AccountType.ASSET }],
      });
    });

    test("stops at the next document", async () => {
      const result = await Banana.create().prepareAccounts({
        bytes: encodeLines([
          { table: { name: "Accounts" } },
          { columnNames: ACCOUNTS_COLUMNS },
          ["", "", "1020", "Bank", "1", "", 0],
          { document: { fileName: "other.ac2" } },
          ["", "", "1030", "Other bank", "1", "", 0],
        ]),
      });

      expect(result).toEqual({
        status: "success",
        result: [{ code: "1020", name: "Bank", parentCode: undefined, type: AccountType.ASSET }],
      });
    });

    test("returns an error when a row has missing values", async () => {
      const { status } = await Banana.create().prepareAccounts({
        bytes: accountsFile([["", "", "1020", "Bank"]]),
      });

      expect(status).toBe("error");
    });

    test("returns an error when the file has no accounts", async () => {
      const { status } = await Banana.create().prepareAccounts({
        bytes: encodeLines([{ table: { name: "Transactions" } }, { columnNames: ["Date"] }]),
      });

      expect(status).toBe("error");
    });

    test("returns an error when the accounts have no column names", async () => {
      const { status } = await Banana.create().prepareAccounts({
        bytes: encodeLines([
          { table: { name: "Accounts" } },
          ["", "", "1020", "Bank", "1", "", 0],
          { table: { name: "Transactions" } },
          { columnNames: ["Date"] },
        ]),
      });

      expect(status).toBe("error");
    });

    test("returns an error when the file is not a JCSV file", async () => {
      const { status } = await Banana.create().prepareAccounts({
        bytes: new TextEncoder().encode("Account\tDescription\r\n1020\tBank"),
      });

      expect(status).toBe("error");
    });
  });

  describe("prepareBalances", () => {
    const validOn = new Date(Date.UTC(2026, 6, 1));

    test("reads the opening balances with the sign of Banana", async () => {
      const result = await Banana.create().prepareBalances({
        validOn,
        bytes: accountsFile([
          ["", "", "1020", "Bank", "1", "", 150.35],
          ["", "", "2000", "Creditors", "2", "", -50.35],
          ["", "", "2800", "Capital", "2", "", -100],
        ]),
      });

      expect(result).toEqual({
        status: "success",
        result: [
          { code: "1020", amount: 150.35 },
          { code: "2000", amount: -50.35 },
          { code: "2800", amount: -100 },
        ],
      });
    });

    test("ignores sections, groups, cost centers, expenses and income", async () => {
      const result = await Banana.create().prepareBalances({
        validOn,
        bytes: accountsFile([
          ["*", "", "", "BALANCE SHEET", "", "", 0],
          ["", "", "1020", "Bank", "1", "100", 100],
          ["", "100", "", "Cash and banks", "", "", 100],
          ["", "", ".EMB", "Packaging", "", "ST", 10],
          ["", "", "6500", "Office", "3", "", 20],
          ["", "", "3000", "Sales", "4", "", -30],
        ]),
      });

      expect(result).toEqual({ status: "success", result: [{ code: "1020", amount: 100 }] });
    });

    test("returns an error when an opening balance is not a number", async () => {
      const { status } = await Banana.create().prepareBalances({
        validOn,
        bytes: accountsFile([["", "", "1020", "Bank", "1", "", "100.00"]]),
      });

      expect(status).toBe("error");
    });

    describe("at the end of a period", () => {
      const prepareBalances = (date: Date) =>
        Banana.create().prepareBalances({
          validOn: date,
          bytes: encodeLines([
            { table: { name: "FileInfo" } },
            { columnNames: ["IdXml", "ValueXml"] },
            ["OpeningDate", "2026-01-01"],
            { table: { name: "AccountsReport" } },
            {
              columnNames: [
                "Group",
                "Account",
                "BClass",
                "Balance_1",
                "BalanceBudget_2",
                "Balance_3",
              ],
            },
            {
              columns: [
                { name: "Account" },
                { name: "Balance_1", header2: "31.03.2026" },
                { name: "BalanceBudget_2", header2: "30.06.2026" },
                { name: "Balance_3", header2: "30.06.2026" },
              ],
            },
            ["100", "", "", 70, 0, 120],
            ["", "1020", "1", 70, 99, 120],
            ["", "2800", "2", -100, 99, -100],
            ["", "6000", "3", 40, 99, 30],
            ["", "3000", "4", -10, 99, -50],
            ["", ".EMB", "", 5, 99, 5],
          ]),
        });

      test("reads the balances of the date, expenses and income included", async () => {
        const result = await prepareBalances(new Date(Date.UTC(2026, 5, 30)));

        expect(result).toEqual({
          status: "success",
          result: [
            { code: "1020", amount: 120 },
            { code: "2800", amount: -100 },
            { code: "6000", amount: 30 },
            { code: "3000", amount: -50 },
          ],
        });
      });

      test("returns an error when no period ends on the date", async () => {
        const { status } = await prepareBalances(new Date(Date.UTC(2026, 7, 17)));

        expect(status).toBe("error");
      });

      test("returns an error when the file has no balances by period", async () => {
        const { status } = await Banana.create().prepareBalances({
          validOn: new Date(Date.UTC(2026, 8, 30)),
          bytes: accountsFile([["", "", "1020", "Bank", "1", "", 100]]),
        });

        expect(status).toBe("error");
      });
    });

    test("returns an error when the file has no opening date", async () => {
      const { status } = await Banana.create().prepareBalances({
        validOn,
        bytes: encodeLines([
          { table: { name: "FileInfo" } },
          { columnNames: ["IdXml", "ValueXml"] },
          ["BasicCurrency", "CHF"],
          { table: { name: "Accounts" } },
          { columnNames: ACCOUNTS_COLUMNS },
          ["", "", "1020", "Bank", "1", "", 100],
        ]),
      });

      expect(status).toBe("error");
    });
  });

  describe("prepareClients", () => {
    const prepareClients = async ({
      accounts,
      customersGroup = "110A",
    }: {
      accounts: Record<string, string>[];
      customersGroup?: string;
    }) => {
      const columns = [
        ...new Set([
          "Group",
          "Account",
          "Description",
          "BClass",
          "Gr",
          ...accounts.flatMap((account) => Object.keys(account)),
        ]),
      ];

      const result = await Banana.create().prepareClients({
        bytes: encodeLines([
          { table: { name: "FileInfo" } },
          { columnNames: ["IdXml", "ValueXml"] },
          ["CustomersGroup", customersGroup],
          { table: { name: "Accounts" } },
          { columnNames: columns },
          ...accounts.map((account) => columns.map((column) => account[column] ?? "")),
        ]),
      });

      if (result.status === "error") {
        throw result.err;
      }

      return result.result;
    };

    test("reads the accounts of the customers group, directly or through other groups", async () => {
      const clients = await prepareClients({
        accounts: [
          { Account: "1020", Description: "Bank", BClass: "1", Gr: "100" },
          { Account: "110001", Description: "Client A", BClass: "1", Gr: "CLI" },
          { Account: "110002", Description: "Client B", BClass: "1", Gr: "110A" },
          { Account: "200001", Description: "Supplier A", BClass: "2", Gr: "SUP" },
          { Group: "CLI", Description: "Total clients", Gr: "110A" },
          { Group: "110A", Description: "Clients", Gr: "110" },
          { Group: "110", Description: "Receivables", Gr: "10" },
          { Group: "SUP", Description: "Total suppliers", Gr: "200A" },
        ],
      });

      expect(clients).toEqual([
        { type: ClientType.COMPANY, name: "Client A", contacts: [] },
        { type: ClientType.COMPANY, name: "Client B", contacts: [] },
      ]);
    });

    test("returns no clients without a customers group", async () => {
      const clients = await prepareClients({
        accounts: [{ Account: "110001", Description: "Client A", BClass: "1", Gr: "CLI" }],
        customersGroup: "",
      });

      expect(clients).toEqual([]);
    });

    test("does not loop on groups that refer to each other", async () => {
      const clients = await prepareClients({
        accounts: [
          { Account: "1020", Description: "Bank", BClass: "1", Gr: "A" },
          { Group: "A", Gr: "B" },
          { Group: "B", Gr: "A" },
        ],
      });

      expect(clients).toEqual([]);
    });

    test("reads groups with as many levels as the maximum", async () => {
      const clients = await prepareClients({
        accounts: [
          { Account: "110001", Description: "Client A", BClass: "1", Gr: "G0" },
          ...groupsChain(BANANA_GROUPS_MAX_DEPTH),
        ],
        customersGroup: `G${BANANA_GROUPS_MAX_DEPTH - 1}`,
      });

      expect(clients).toHaveLength(1);
    });

    test("returns an error when the groups have more levels than the maximum", async () => {
      await expect(
        prepareClients({
          accounts: [
            { Account: "110001", Description: "Client A", BClass: "1", Gr: "G0" },
            ...groupsChain(BANANA_GROUPS_MAX_DEPTH + 1),
          ],
        }),
      ).rejects.toThrow("The groups have more than 50 levels.");
    });

    test("converts a company and its contact", async () => {
      const clients = await prepareClients({
        accounts: [
          {
            Account: "110001",
            Description: "Account name",
            BClass: "1",
            Gr: "110A",
            OrganisationName: " Muster AG ",
            FirstName: "Anna",
            FamilyName: "Beispiel",
            Street: "Musterstrasse",
            BuildingNumber: "1",
            PostalCode: "8000",
            Locality: "Zürich",
            CountryCode: "ch",
            PhoneMain: "+41 44 000 00 00",
            PhoneMobile: "+41 79 000 00 00",
            EmailWork: "info@example.com",
            Website: "https://example.com",
            VatNumber: "CHE-123.456.789 MWST",
          },
        ],
      });

      expect(clients).toEqual([
        {
          type: ClientType.COMPANY,
          name: "Muster AG",
          address: "Musterstrasse",
          buildingNumber: "1",
          postalCode: "8000",
          city: "Zürich",
          country: "CH",
          email: "info@example.com",
          phone: "+41 79 000 00 00",
          website: "https://example.com",
          vatNumber: "CHE-123.456.789 MWST",
          contacts: [{ lastName: "Beispiel", firstName: "Anna" }],
        },
      ]);
    });

    test("converts a person", async () => {
      const clients = await prepareClients({
        accounts: [
          {
            Account: "110001",
            BClass: "1",
            Gr: "110A",
            FirstName: "Anna",
            FamilyName: "Beispiel",
            POBox: "Postfach 1",
            Country: "Schweiz",
            PhoneMain: "+41 44 000 00 00",
          },
        ],
      });

      expect(clients).toEqual([
        {
          type: ClientType.INDIVIDUAL,
          name: "Anna Beispiel",
          address: "Postfach 1",
          country: "CH",
          phone: "+41 44 000 00 00",
          contacts: [],
        },
      ]);
    });

    test("keeps a building number longer than 16 characters in the address", async () => {
      const clients = await prepareClients({
        accounts: [
          {
            Account: "110001",
            BClass: "1",
            Gr: "110A",
            OrganisationName: "Muster AG",
            Street: "Musterstrasse",
            BuildingNumber: "1, second floor left",
          },
        ],
      });

      expect(clients).toEqual([
        {
          type: ClientType.COMPANY,
          name: "Muster AG",
          address: "Musterstrasse 1, second floor left",
          contacts: [],
        },
      ]);
    });

    test("uses the family name alone as the name of a company", async () => {
      const clients = await prepareClients({
        accounts: [
          {
            Account: "110001",
            Description: "Account name",
            BClass: "1",
            Gr: "110A",
            FamilyName: "Muster AG",
          },
        ],
      });

      expect(clients).toEqual([{ type: ClientType.COMPANY, name: "Muster AG", contacts: [] }]);
    });

    test("uses the account code of a client without any name", async () => {
      const clients = await prepareClients({
        accounts: [{ Account: "110001", BClass: "1", Gr: "110A" }],
      });

      expect(clients).toEqual([{ type: ClientType.COMPANY, name: "110001", contacts: [] }]);
    });

    test("leaves out a VAT number which is not Swiss", async () => {
      const clients = await prepareClients({
        accounts: [
          {
            Account: "110001",
            Description: "Client A",
            BClass: "1",
            Gr: "110A",
            VatNumber: "DE123456789",
          },
        ],
      });

      expect(clients).toEqual([{ type: ClientType.COMPANY, name: "Client A", contacts: [] }]);
    });
  });
});
