import {
  assertNonNullish,
  assertNotEmptyString,
  encodeWithCodecs,
  isArrayAtLeastOne,
  isEmptyString,
  isNullish,
  nonNullish,
  notEmptyString,
  type Nullable,
  type Option,
  type Result,
  tryCatch,
  VatNumberSchema,
} from "@usenullish/nullish-common";
import * as z from "zod";
import { AccountType, ClientType, MigrationProvider } from "@usenullish/nullish-schema/db";
import { countryCode } from "../_countries";
import { ForeignAccounting } from "../provider";
import { type Migration, MigrationSchema } from "@usenullish/nullish-schema/migration";

const JcsvTableSchema = z.object({ table: z.object({ name: z.string() }) });

const JcsvDocumentSchema = z.object({ document: z.unknown() });

const JcsvColumnNamesSchema = z.object({ columnNames: z.array(z.string()) });

const JcsvRowSchema = z.array(z.unknown());

const AccountRowSchema = z.object({
  Group: z.string(),
  Account: z.string(),
  Description: z.string(),
  BClass: z.string(),
  Gr: z.string(),
});

const BalanceRowSchema = AccountRowSchema.pick({ Account: true, BClass: true }).extend({
  Opening: z.number(),
});

const ClosingBalanceRowSchema = BalanceRowSchema.extend({ Balance: z.number() });

const FileInfoRowSchema = z.object({ IdXml: z.string(), ValueXml: z.string() });

// The columns of the VAT and of the foreign currencies are only exported when the file uses them.
const TransactionRowSchema = z.object({
  Date: z.string(),
  Doc: z.string(),
  DocInvoice: z.string().optional(),
  Description: z.string(),
  AccountDebit: z.string(),
  AccountCredit: z.string(),
  AmountCurrency: z.number().optional(),
  ExchangeCurrency: z.string().optional(),
  Amount: z.number(),
  VatAccount: z.string().optional(),
  VatPosted: z.number().optional(),
});

// The columns of the addresses are only exported when the file has them.
const ClientRowSchema = AccountRowSchema.extend({
  FirstName: z.string().optional(),
  FamilyName: z.string().optional(),
  OrganisationName: z.string().optional(),
  Street: z.string().optional(),
  BuildingNumber: z.string().optional(),
  POBox: z.string().optional(),
  PostalCode: z.string().optional(),
  Locality: z.string().optional(),
  Country: z.string().optional(),
  CountryCode: z.string().optional(),
  PhoneMain: z.string().optional(),
  PhoneMobile: z.string().optional(),
  EmailWork: z.string().optional(),
  Website: z.string().optional(),
  VatNumber: z.string().optional(),
});

type AccountRow = z.infer<typeof AccountRowSchema>;
type ClientRow = z.infer<typeof ClientRowSchema>;
type TransactionRow = z.infer<typeof TransactionRowSchema>;

type ForeignAccount = Migration["Foreign"]["Account"];
type ForeignJournalEntry = Migration["Foreign"]["JournalEntry"];
type ForeignJournalLine = Migration["Foreign"]["JournalLine"];

interface ForeignAmount {
  currency: string;
  amount: number;
}

interface JournalSide {
  code: string;
  units: number;
  foreign: Option<ForeignAmount>;
  description: string;
}

const AMOUNT_UNITS = 100;
const EXCHANGE_RATE_DECIMALS = 10;

const toUnits = (amount: number): number => Math.round(amount * AMOUNT_UNITS);
const fromUnits = (units: number): number => units / AMOUNT_UNITS;

@ForeignAccounting
export class Banana {
  static create(): Banana {
    return new this();
  }

  get name(): MigrationProvider {
    return MigrationProvider.BANANA;
  }

  async prepareAccounts({
    bytes,
  }: {
    bytes: Uint8Array;
  }): Promise<Result<Migration["ForeignEncoded"]["Accounts"]>> {
    return await tryCatch(async () => {
      const rows = this.#readTable({ bytes, name: "Accounts", schema: AccountRowSchema });

      const groupsByCode = new Map<AccountRow["Group"], AccountRow>(
        rows.filter(({ Group }) => notEmptyString(Group)).map((row) => [row.Group, row]),
      );

      const mapLiabilityEquity = (code: string): AccountType.LIABILITY | AccountType.EQUITY =>
        code.startsWith("28") || code.startsWith("29") ? AccountType.EQUITY : AccountType.LIABILITY;

      const mapAccountType = ({ Account, BClass }: AccountRow): Nullable<AccountType> => {
        switch (BClass) {
          case "1":
            return AccountType.ASSET;
          case "2":
            return mapLiabilityEquity(Account);
          case "3":
            return AccountType.EXPENSE;
          case "4":
            return AccountType.INCOME;
          default:
            return null;
        }
      };

      const isNumericCode = (code: string): boolean => /^\d+$/.test(code);

      const mapGroupType = ({ Group }: AccountRow): Nullable<AccountType> => {
        if (!isNumericCode(Group)) {
          return null;
        }

        switch (Group.charAt(0)) {
          case "1":
            return AccountType.ASSET;
          case "2":
            return mapLiabilityEquity(Group);
          case "3":
            return AccountType.INCOME;
          case "4":
          case "5":
          case "6":
          case "7":
          case "8":
            return AccountType.EXPENSE;
          case "9":
            return AccountType.CLOSING;
          default:
            return null;
        }
      };

      // Banana mixes numeric groups with others, e.g. 110001 > CLI > 110A > 110. Only the numeric ones
      // become accounts. The totals link the classes together, e.g. 3 > E1 > ... > 2979, that's why the
      // parent must also start with the same digit.
      const findParentCode = ({
        code,
        groupCode,
        visited = [],
      }: {
        code: string;
        groupCode: string;
        visited?: string[];
      }): Option<string> => {
        const group = groupsByCode.get(groupCode);

        if (isNullish(group) || visited.includes(groupCode)) {
          return undefined;
        }

        if (
          nonNullish(mapGroupType(group)) &&
          groupCode !== code &&
          groupCode.charAt(0) === code.charAt(0)
        ) {
          return groupCode;
        }

        return findParentCode({ code, groupCode: group.Gr, visited: [...visited, groupCode] });
      };

      const mapAccount = ({
        code,
        type,
        row: { Description, Gr },
      }: {
        code: string;
        type: Nullable<AccountType>;
        row: AccountRow;
      }): ForeignAccount[] => {
        if (isNullish(type)) {
          return [];
        }

        const name = Description.trim();

        return [
          {
            name: notEmptyString(name) ? name : undefined,
            code,
            parentCode: findParentCode({ code, groupCode: Gr }),
            type,
          },
        ];
      };

      const accounts = rows.flatMap((row) =>
        notEmptyString(row.Account)
          ? mapAccount({ code: row.Account, type: mapAccountType(row), row })
          : mapAccount({ code: row.Group, type: mapGroupType(row), row }),
      );

      return encodeWithCodecs({
        schema: MigrationSchema.Foreign.ForeignAccountsSchema,
        value: accounts,
      });
    });
  }

  async prepareBalances({
    bytes,
    validOn,
  }: {
    bytes: Uint8Array;
    validOn: Date;
  }): Promise<Result<Migration["ForeignEncoded"]["Balances"]>> {
    return await tryCatch(async () => {
      this.#assertOpeningDate({ bytes, validOn });

      const rows = this.#readTable({ bytes, name: "Accounts", schema: BalanceRowSchema });

      const balances = rows
        .filter(({ Account, BClass }) => notEmptyString(Account) && ["1", "2"].includes(BClass))
        .map(({ Account, Opening }) => ({ code: Account, amount: Opening }));

      return encodeWithCodecs({
        schema: MigrationSchema.Foreign.ForeignBalancesSchema,
        value: balances,
      });
    });
  }

  // ⚠️ The VAT codes are not migrated. The VAT is booked as Banana posted it but the declarations of the
  // migrated entries are done in Banana.
  async prepareJournal({
    bytes,
  }: {
    bytes: Uint8Array;
  }): Promise<Result<Migration["ForeignEncoded"]["Journal"]>> {
    return await tryCatch(async () => {
      const baseCurrency = this.#readBaseCurrency({ bytes });

      // An entry is either a row with a debit and a credit account or several rows with one of them, which
      // ends when its debits equal its credits.
      const groupRows = (rows: TransactionRow[]): [TransactionRow, ...TransactionRow[]][] => {
        const { groups, open } = rows.reduce<{
          groups: [TransactionRow, ...TransactionRow[]][];
          open: TransactionRow[];
          units: number;
        }>(
          ({ groups, open, units }, row) => {
            const { AccountDebit, AccountCredit, Amount } = row;

            const total =
              units +
              (notEmptyString(AccountDebit) ? toUnits(Amount) : 0) -
              (notEmptyString(AccountCredit) ? toUnits(Amount) : 0);

            const [first, ...others] = [...open, row];

            if (total !== 0 || isNullish(first)) {
              return { groups, open: [...open, row], units: total };
            }

            groups.push([first, ...others]);

            return { groups, open: [], units: 0 };
          },
          { groups: [], open: [], units: 0 },
        );

        if (isArrayAtLeastOne(open)) {
          throw new Error(`The entry of ${open[0].Date} "${open[0].Description}" is not balanced.`);
        }

        return groups;
      };

      const normalizeNegativeAmount = (row: TransactionRow): TransactionRow => {
        const { Amount, AmountCurrency, AccountDebit, AccountCredit } = row;

        if (Amount > 0) {
          return row;
        }

        return {
          ...row,
          Amount: -Amount,
          AmountCurrency: nonNullish(AmountCurrency) ? -AmountCurrency : undefined,
          AccountDebit: AccountCredit,
          AccountCredit: AccountDebit,
        };
      };

      const rows = this.#readTable({
        bytes,
        name: "Transactions",
        schema: TransactionRowSchema,
      })
        .filter(
          ({ Amount, AccountDebit, AccountCredit }) =>
            Amount !== 0 && (notEmptyString(AccountDebit) || notEmptyString(AccountCredit)),
        )
        .map(normalizeNegativeAmount);

      const entries = groupRows(rows).map((group) => this.#mapEntry({ rows: group, baseCurrency }));

      this.#assertClosingBalances({ bytes, entries });

      return encodeWithCodecs({
        schema: MigrationSchema.Foreign.ForeignJournalSchema,
        value: entries,
      });
    });
  }

  // The clients are the accounts of the group set as customers group in the file, directly or through
  // other groups, e.g. 110001 > CLI > 110A.
  async prepareClients({
    bytes,
  }: {
    bytes: Uint8Array;
  }): Promise<Result<Migration["ForeignEncoded"]["Clients"]>> {
    return await tryCatch(async () => {
      const customersGroup = this.#readFileInfo({ bytes, id: "CustomersGroup" });

      const rows = this.#readTable({ bytes, name: "Accounts", schema: ClientRowSchema });

      const parentGroups = new Map<string, string>(
        rows.filter(({ Group }) => notEmptyString(Group)).map(({ Group, Gr }) => [Group, Gr]),
      );

      const isCustomer = ({
        groupCode,
        visited = [],
      }: {
        groupCode: Option<string>;
        visited?: string[];
      }): boolean => {
        if (isEmptyString(groupCode) || visited.includes(groupCode)) {
          return false;
        }

        return (
          groupCode === customersGroup ||
          isCustomer({ groupCode: parentGroups.get(groupCode), visited: [...visited, groupCode] })
        );
      };

      const cell = (value: Option<string>): Option<string> => {
        const trimmed = value?.trim();
        return notEmptyString(trimmed) ? trimmed : undefined;
      };

      const join = (...values: Option<string>[]): Option<string> =>
        cell(values.map(cell).filter(notEmptyString).join(" "));

      const mapCountry = ({ CountryCode, Country }: ClientRow): Option<string> => {
        const code = cell(CountryCode)?.toUpperCase();

        if (nonNullish(code) && /^[A-Z]{2}$/.test(code)) {
          return code;
        }

        const countryName = cell(Country);

        return nonNullish(countryName) ? countryCode({ countryName }) : undefined;
      };

      const mapClient = (row: ClientRow): Migration["Foreign"]["Client"] => {
        const firstName = cell(row.FirstName);
        const familyName = cell(row.FamilyName);
        const organisationName = cell(row.OrganisationName);

        const isIndividual = isNullish(organisationName) && nonNullish(firstName);

        // Banana uses the family name for the name of a company as well
        const name = isIndividual ? join(firstName, familyName) : (organisationName ?? familyName);

        const clientName = name ?? cell(row.Description) ?? row.Account;

        const lastName = familyName ?? firstName;

        const contacts =
          nonNullish(organisationName) && nonNullish(lastName)
            ? [{ lastName, firstName: nonNullish(familyName) ? firstName : undefined }]
            : [];

        // The database only accepts Swiss VAT numbers
        const vatNumber = VatNumberSchema.safeParse(cell(row.VatNumber)).data;

        return {
          type: isIndividual ? ClientType.INDIVIDUAL : ClientType.COMPANY,
          name: clientName,
          address: join(row.Street, row.BuildingNumber) ?? cell(row.POBox),
          postalCode: cell(row.PostalCode),
          city: cell(row.Locality),
          country: mapCountry(row),
          email: cell(row.EmailWork),
          phone: cell(row.PhoneMobile) ?? cell(row.PhoneMain),
          website: cell(row.Website),
          vatNumber,
          contacts,
        };
      };

      const clients = rows
        .filter(({ Account, Gr }) => notEmptyString(Account) && isCustomer({ groupCode: Gr }))
        .map(mapClient);

      return encodeWithCodecs({
        schema: MigrationSchema.Foreign.ForeignClientsSchema,
        value: clients,
      });
    });
  }

  async prepareInvoices(): Promise<Result<Migration["ForeignEncoded"]["Invoices"]>> {
    return { status: "error", err: new Error("The invoices of Banana are not supported.") };
  }

  #readBaseCurrency({ bytes }: { bytes: Uint8Array }): string {
    const currency = this.#readFileInfo({ bytes, id: "BasicCurrency" });

    assertNotEmptyString(currency, "The file has no base currency.");

    return currency;
  }

  #assertOpeningDate({ bytes, validOn }: { bytes: Uint8Array; validOn: Date }) {
    const openingDate = z.iso.date().parse(this.#readFileInfo({ bytes, id: "OpeningDate" }));

    if (new Date(openingDate).getTime() !== validOn.getTime()) {
      throw new Error(`The opening date of the file is ${openingDate}.`);
    }
  }

  #readFileInfo({ bytes, id }: { bytes: Uint8Array; id: string }): Option<string> {
    return this.#readTable({ bytes, name: "FileInfo", schema: FileInfoRowSchema }).find(
      ({ IdXml }) => IdXml === id,
    )?.ValueXml;
  }

  #mapEntry({
    rows,
    baseCurrency,
  }: {
    rows: [TransactionRow, ...TransactionRow[]];
    baseCurrency: string;
  }): ForeignJournalEntry {
    const [{ Date: date, Description }] = rows;

    if (rows.some((row) => row.Date !== date)) {
      throw new Error(`The rows of the entry of ${date} "${Description}" have different dates.`);
    }

    const reference = rows
      .flatMap(({ Doc, DocInvoice, Description }) => [Doc, DocInvoice, Description])
      .map((value) => value?.trim())
      .find(notEmptyString);

    assertNotEmptyString(reference, `The entry of ${date} has no reference.`);

    const doubleRows = rows.filter(
      ({ AccountDebit, AccountCredit }) =>
        notEmptyString(AccountDebit) && notEmptyString(AccountCredit),
    );

    const mapSide = ({
      row: { Amount, AmountCurrency, ExchangeCurrency, Description },
      code,
      baseCurrency,
    }: {
      row: TransactionRow;
      code: string;
      baseCurrency: string;
    }): JournalSide => ({
      code,
      units: toUnits(Amount),
      foreign:
        notEmptyString(ExchangeCurrency) &&
        ExchangeCurrency !== baseCurrency &&
        nonNullish(AmountCurrency) &&
        AmountCurrency !== 0
          ? { currency: ExchangeCurrency, amount: AmountCurrency }
          : undefined,
      description: Description.trim(),
    });

    const debits = rows
      .filter(({ AccountCredit }) => isEmptyString(AccountCredit))
      .map((row) => mapSide({ row, code: row.AccountDebit, baseCurrency }));

    const credits = rows
      .filter(({ AccountDebit }) => isEmptyString(AccountDebit))
      .map((row) => mapSide({ row, code: row.AccountCredit, baseCurrency }));

    const lines = [
      ...doubleRows.map((row) =>
        this.#mapLine({
          debit: mapSide({ row, code: row.AccountDebit, baseCurrency }),
          credit: mapSide({ row, code: row.AccountCredit, baseCurrency }),
          baseCurrency,
        }),
      ),
      ...this.#pairSides({ debits, credits, baseCurrency }),
      ...rows.flatMap((row) => this.#mapVatLine({ row, baseCurrency })),
    ];

    if (!isArrayAtLeastOne(lines)) {
      throw new Error(`The entry of ${date} "${Description}" has no lines.`);
    }

    return { reference, validOn: new Date(`${date}T00:00:00.000Z`), lines };
  }

  #pairSides({
    debits: [debit, ...debits],
    credits: [credit, ...credits],
    baseCurrency,
  }: {
    debits: JournalSide[];
    credits: JournalSide[];
    baseCurrency: string;
  }): ForeignJournalLine[] {
    if (isNullish(debit) || isNullish(credit)) {
      return [];
    }

    const units = Math.min(debit.units, credit.units);

    const splitSide = ({
      side,
      units,
    }: {
      side: JournalSide;
      units: number;
    }): [JournalSide, JournalSide[]] => {
      if (side.units === units) {
        return [side, []];
      }

      const { foreign } = side;

      const splitForeign = (amount: number): Option<ForeignAmount> =>
        nonNullish(foreign) && amount !== 0 ? { ...foreign, amount } : undefined;

      const foreignUnits = toUnits(foreign?.amount ?? 0);
      const splitUnits = Math.round((foreignUnits * units) / side.units);

      return [
        { ...side, units, foreign: splitForeign(fromUnits(splitUnits)) },
        [
          {
            ...side,
            units: side.units - units,
            foreign: splitForeign(fromUnits(foreignUnits - splitUnits)),
          },
        ],
      ];
    };

    const [pairedDebit, debitRest] = splitSide({ side: debit, units });
    const [pairedCredit, creditRest] = splitSide({ side: credit, units });

    return [
      this.#mapLine({ debit: pairedDebit, credit: pairedCredit, baseCurrency }),
      ...this.#pairSides({
        debits: [...debitRest, ...debits],
        credits: [...creditRest, ...credits],
        baseCurrency,
      }),
    ];
  }

  #mapLine({
    debit,
    credit,
    baseCurrency,
  }: {
    debit: JournalSide;
    credit: JournalSide;
    baseCurrency: string;
  }): ForeignJournalLine {
    const { units } = debit;
    const foreign = debit.foreign ?? credit.foreign;

    // A line has a single currency and exchange rate for both its accounts.
    if (
      nonNullish(debit.foreign) &&
      nonNullish(credit.foreign) &&
      (debit.foreign.currency !== credit.foreign.currency ||
        toUnits(debit.foreign.amount) !== toUnits(credit.foreign.amount))
    ) {
      throw new Error(
        `The entry "${debit.description}" mixes foreign currencies or exchange rates, which is not supported.`,
      );
    }

    return {
      codes: { debit: debit.code, credit: credit.code },
      amount: foreign?.amount ?? fromUnits(units),
      currency: foreign?.currency ?? baseCurrency,
      exchangeRate: nonNullish(foreign)
        ? Number((fromUnits(units) / foreign.amount).toFixed(EXCHANGE_RATE_DECIMALS))
        : 1,
      description: notEmptyString(debit.description) ? debit.description : undefined,
    };
  }

  // The rows hold the amounts with their VAT. Banana posts the VAT on its account, on the debit when
  // positive, and takes it back from the debit account of the row, or on the credit when negative, and
  // takes it back from the credit account.
  #mapVatLine({
    row: { Date: date, Description, AccountDebit, AccountCredit, VatAccount, VatPosted },
    baseCurrency,
  }: {
    row: TransactionRow;
    baseCurrency: string;
  }): ForeignJournalLine[] {
    if (isNullish(VatPosted) || VatPosted === 0) {
      return [];
    }

    const isDebit = VatPosted > 0;
    const code = isDebit ? AccountDebit : AccountCredit;

    assertNotEmptyString(VatAccount, `The entry of ${date} "${Description}" has no VAT account.`);
    assertNotEmptyString(
      code,
      `The VAT of the entry of ${date} "${Description}" cannot be taken back from an account.`,
    );

    const description = Description.trim();

    return [
      {
        codes: isDebit ? { debit: VatAccount, credit: code } : { debit: code, credit: VatAccount },
        amount: Math.abs(VatPosted),
        currency: baseCurrency,
        exchangeRate: 1,
        description: notEmptyString(description) ? description : undefined,
      },
    ];
  }

  // The file holds the closing balance of each account. Opening balance + converted entries must give
  // the same amount. If not, the conversion is wrong and the file is refused.
  #assertClosingBalances({
    bytes,
    entries,
  }: {
    bytes: Uint8Array;
    entries: ForeignJournalEntry[];
  }) {
    const accounts = this.#readTable({
      bytes,
      name: "Accounts",
      schema: ClosingBalanceRowSchema,
    }).filter(({ Account, BClass }) => notEmptyString(Account) && /^[1-4]$/.test(BClass));

    const movements = entries
      .flatMap(({ lines }) => lines)
      .reduce<Map<string, number>>((acc, { codes: { debit, credit }, amount, exchangeRate }) => {
        const units = toUnits(amount * exchangeRate);

        acc.set(debit, (acc.get(debit) ?? 0) + units);
        acc.set(credit, (acc.get(credit) ?? 0) - units);

        return acc;
      }, new Map());

    const codes = new Set(accounts.map(({ Account }) => Account));

    const different = [
      ...accounts
        .filter(
          ({ Account, Opening, Balance }) =>
            toUnits(Opening) + (movements.get(Account) ?? 0) !== toUnits(Balance),
        )
        .map(({ Account }) => Account),
      ...[...movements.keys()].filter((code) => !codes.has(code)),
    ];

    if (isArrayAtLeastOne(different)) {
      throw new Error(
        `The converted journal does not match the balances of the accounts: ${different.join(", ")}`,
      );
    }
  }

  // A JCSV file holds one JSON value per line: the name of a table, then its column names, then its
  // rows as arrays, until the next table.
  #readTable<T extends z.ZodType>({
    bytes,
    name,
    schema,
  }: {
    bytes: Uint8Array;
    name: string;
    schema: T;
  }): z.output<T>[] {
    const lines = new TextDecoder()
      .decode(bytes)
      .split(/\r?\n/)
      .filter((line) => notEmptyString(line.trim()) && !line.startsWith("//"))
      .map((line): unknown => JSON.parse(line));

    const start = lines.findIndex(
      (line) => JcsvTableSchema.safeParse(line).data?.table.name === name,
    );

    if (start === -1) {
      throw new Error(`The file has no table ${name}.`);
    }

    const rest = lines.slice(start + 1);
    const end = rest.findIndex(
      (line) =>
        JcsvTableSchema.safeParse(line).success || JcsvDocumentSchema.safeParse(line).success,
    );
    const section = end === -1 ? rest : rest.slice(0, end);

    const columnNames = section
      .map((line) => JcsvColumnNamesSchema.safeParse(line).data?.columnNames)
      .find(nonNullish);

    assertNonNullish(columnNames, `The table ${name} has no column names.`);

    return section
      .filter((line) => Array.isArray(line))
      .map((line) => {
        const cells = JcsvRowSchema.length(columnNames.length).parse(line);

        return schema.parse(
          Object.fromEntries(columnNames.map((columnName, index) => [columnName, cells[index]])),
        );
      });
  }
}
