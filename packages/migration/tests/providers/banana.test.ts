import { assertNonNullish } from "@usenullish/nullish-common";
import { AccountType, ClientType } from "@usenullish/nullish-schema/db";
import { describe, expect, test } from "bun:test";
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

const TRANSACTIONS_COLUMNS = [
  "Date",
  "Doc",
  "DocInvoice",
  "Description",
  "AccountDebit",
  "AccountCredit",
  "AmountCurrency",
  "ExchangeCurrency",
  "Amount",
  "VatAccount",
  "VatPosted",
];

interface TestTransaction {
  date?: string;
  doc?: string;
  invoice?: string;
  description?: string;
  debit?: string;
  credit?: string;
  foreign?: [number, string];
  amount?: number;
  vat?: number;
}

const prepareJournal = ({
  transactions,
  balances,
}: {
  transactions: TestTransaction[];
  balances: Record<string, number>;
}) =>
  Banana.create().prepareJournal({
    bytes: encodeLines([
      { table: { name: "FileInfo" } },
      { columnNames: ["IdXml", "ValueXml"] },
      ["BasicCurrency", "CHF"],
      { table: { name: "Accounts" } },
      { columnNames: ["Account", "BClass", "Opening", "Balance"] },
      ...Object.entries(balances).map(([code, balance]) => [code, "1", 10, 10 + balance]),
      { table: { name: "Transactions" } },
      { columnNames: TRANSACTIONS_COLUMNS },
      ...transactions.map(
        ({
          date = "2026-01-15",
          doc = "1",
          invoice = "",
          description = "Text",
          debit = "",
          credit = "",
          foreign: [foreignAmount, foreignCurrency] = [0, ""],
          amount = 0,
          vat = 0,
        }) => [
          date,
          doc,
          invoice,
          description,
          debit,
          credit,
          foreignAmount,
          foreignCurrency,
          amount,
          vat === 0 ? "" : "2201",
          vat,
        ],
      ),
    ]),
  });

const journalLines = async (args: Parameters<typeof prepareJournal>[0]) => {
  const result = await prepareJournal(args);

  if (result.status === "error") {
    throw result.err;
  }

  return result.result.map(({ lines }) =>
    lines.map(({ codes: { debit, credit }, amount, currency, exchangeRate }) => [
      debit,
      credit,
      amount,
      currency,
      exchangeRate,
    ]),
  );
};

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

describe("Banana", () => {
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

    test("returns an error when the date is not the opening date of the file", async () => {
      const { status } = await Banana.create().prepareBalances({
        validOn: new Date(Date.UTC(2026, 0, 1)),
        bytes: accountsFile([["", "", "1020", "Bank", "1", "", 100]]),
      });

      expect(status).toBe("error");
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

  describe("prepareJournal", () => {
    test("converts a row to an entry without a VAT code", async () => {
      const result = await prepareJournal({
        transactions: [
          { doc: "7", description: "Rent", debit: "6000", credit: "1020", amount: 50 },
        ],
        balances: { "6000": 50, "1020": -50 },
      });

      expect(result).toEqual({
        status: "success",
        result: [
          {
            reference: "7",
            validOn: { __date__: "2026-01-15" },
            lines: [
              {
                codes: { debit: "6000", credit: "1020" },
                amount: 50,
                currency: "CHF",
                exchangeRate: 1,
                description: "Rent",
              },
            ],
          },
        ],
      });
    });

    test("uses the invoice number, then the description, without a document number", async () => {
      const result = await prepareJournal({
        transactions: [
          { doc: "", invoice: "35", debit: "6000", credit: "1020", amount: 50 },
          { doc: "", description: "Rent", debit: "6000", credit: "1020", amount: 50 },
        ],
        balances: { "6000": 100, "1020": -100 },
      });

      expect(result).toMatchObject({
        status: "success",
        result: [{ reference: "35" }, { reference: "Rent" }],
      });
    });

    test("ignores titles and empty rows", async () => {
      const lines = await journalLines({
        transactions: [
          { date: "", doc: "", description: "Title" },
          { date: "", doc: "", description: "" },
        ],
        balances: { "1020": 0 },
      });

      expect(lines).toEqual([]);
    });

    test("pairs the rows of an entry", async () => {
      const lines = await journalLines({
        transactions: [
          { debit: "5000", amount: 80 },
          { credit: "1020", amount: 70 },
          { credit: "2000", amount: 10 },
          { doc: "", debit: "6000", amount: 5 },
          { doc: "", credit: "1020", amount: 5 },
        ],
        balances: { "5000": 80, "6000": 5, "1020": -75, "2000": -10 },
      });

      expect(lines).toEqual([
        [
          ["5000", "1020", 70, "CHF", 1],
          ["5000", "2000", 10, "CHF", 1],
        ],
        [["6000", "1020", 5, "CHF", 1]],
      ]);
    });

    test("books the VAT of a sale, a purchase and their credit notes", async () => {
      const lines = await journalLines({
        transactions: [
          { debit: "1100", credit: "3000", amount: 108.1, vat: -8.1 },
          { debit: "4000", credit: "2000", amount: 216.2, vat: 16.2 },
          { debit: "3000", credit: "1100", amount: 108.1, vat: 8.1 },
          { debit: "2000", credit: "4000", amount: 108.1, vat: -8.1 },
        ],
        balances: { "1100": 0, "3000": 0, "4000": 100, "2000": -108.1, "2201": 8.1 },
      });

      expect(lines).toEqual([
        [
          ["1100", "3000", 108.1, "CHF", 1],
          ["3000", "2201", 8.1, "CHF", 1],
        ],
        [
          ["4000", "2000", 216.2, "CHF", 1],
          ["2201", "4000", 16.2, "CHF", 1],
        ],
        [
          ["3000", "1100", 108.1, "CHF", 1],
          ["2201", "3000", 8.1, "CHF", 1],
        ],
        [
          ["2000", "4000", 108.1, "CHF", 1],
          ["4000", "2201", 8.1, "CHF", 1],
        ],
      ]);
    });

    test("books the VAT of the rows of an entry", async () => {
      const lines = await journalLines({
        transactions: [
          { credit: "3000", amount: 100, vat: -6.2 },
          { credit: "3200", amount: 200, vat: -12.4 },
          { debit: "1020", amount: 300 },
        ],
        balances: { "1020": 300, "3000": -93.8, "3200": -187.6, "2201": -18.6 },
      });

      expect(lines).toEqual([
        [
          ["1020", "3000", 100, "CHF", 1],
          ["1020", "3200", 200, "CHF", 1],
          ["3000", "2201", 6.2, "CHF", 1],
          ["3200", "2201", 12.4, "CHF", 1],
        ],
      ]);
    });

    test("swaps the accounts of a negative amount", async () => {
      const lines = await journalLines({
        transactions: [{ debit: "1020", credit: "6000", amount: -50 }],
        balances: { "6000": 50, "1020": -50 },
      });

      expect(lines).toEqual([[["6000", "1020", 50, "CHF", 1]]]);
    });

    test("derives the exchange rate from the booked amount and books the VAT in the base currency", async () => {
      const lines = await journalLines({
        transactions: [
          { debit: "1024", credit: "3000", foreign: [1077, "EUR"], amount: 1293.39, vat: -92.47 },
          { debit: "1020", credit: "1024", foreign: [500, "EUR"], amount: 525 },
        ],
        balances: { "1024": 768.39, "3000": -1200.92, "2201": -92.47, "1020": 525 },
      });

      expect(lines).toEqual([
        [
          ["1024", "3000", 1077, "EUR", 1.2009192201],
          ["3000", "2201", 92.47, "CHF", 1],
        ],
        [["1020", "1024", 500, "EUR", 1.05]],
      ]);
    });

    test("books an exchange difference without foreign amount in the base currency", async () => {
      const lines = await journalLines({
        transactions: [{ debit: "1024", credit: "6999", foreign: [0, "EUR"], amount: 12.5 }],
        balances: { "1024": 12.5, "6999": -12.5 },
      });

      expect(lines).toEqual([[["1024", "6999", 12.5, "CHF", 1]]]);
    });

    test("pairs a foreign row with rows in the base currency", async () => {
      const lines = await journalLines({
        transactions: [
          { debit: "1024", foreign: [100, "EUR"], amount: 105 },
          { credit: "1100", amount: 84 },
          { credit: "3000", amount: 21 },
        ],
        balances: { "1024": 105, "1100": -84, "3000": -21 },
      });

      expect(lines).toEqual([
        [
          ["1024", "1100", 80, "EUR", 1.05],
          ["1024", "3000", 20, "EUR", 1.05],
        ],
      ]);
    });

    test("returns an error when an entry mixes foreign currencies", async () => {
      const { status } = await prepareJournal({
        transactions: [
          { debit: "1025", foreign: [110, "USD"], amount: 100 },
          { credit: "1024", foreign: [95, "EUR"], amount: 100 },
        ],
        balances: { "1025": 100, "1024": -100 },
      });

      expect(status).toBe("error");
    });

    test("returns an error when an entry is not balanced", async () => {
      const { status } = await prepareJournal({
        transactions: [
          { debit: "5000", amount: 80 },
          { credit: "1020", amount: 70 },
        ],
        balances: { "5000": 80, "1020": -70 },
      });

      expect(status).toBe("error");
    });

    test("returns an error when the rows of an entry have different dates", async () => {
      const { status } = await prepareJournal({
        transactions: [
          { debit: "5000", amount: 80 },
          { date: "2026-01-16", credit: "1020", amount: 80 },
        ],
        balances: { "5000": 80, "1020": -80 },
      });

      expect(status).toBe("error");
    });

    test("returns an error when the entries do not lead to the balances of the accounts", async () => {
      const { status } = await prepareJournal({
        transactions: [{ debit: "6000", credit: "1020", amount: 50 }],
        balances: { "6000": 40, "1020": -50 },
      });

      expect(status).toBe("error");
    });

    test("returns an error when an entry uses an unknown account", async () => {
      const { status } = await prepareJournal({
        transactions: [{ debit: "6000", credit: "1020", amount: 50 }],
        balances: { "1020": -50 },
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
          address: "Musterstrasse 1",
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
