import {
  assertNonNullish,
  encodeWithCodecs,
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
import { BANANA_GROUPS_MAX_DEPTH } from "../_constants";
import { countryCode } from "../_countries";
import { ForeignAccounting, type ForeignAccountingBalancesFilter } from "../provider";
import { type Migration, MigrationSchema } from "@usenullish/nullish-schema/migration";
import { RecordsSchema } from "@usenullish/nullish-schema/records";

const JcsvTableSchema = z.object({ table: z.object({ name: z.string() }) });

const JcsvDocumentSchema = z.object({ document: z.unknown() });

const JcsvColumnNamesSchema = z.object({ columnNames: z.array(z.string()) });

const JcsvColumnsSchema = z.object({
  columns: z.array(z.object({ name: z.string(), header2: z.string().optional() })),
});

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

const FileInfoRowSchema = z.object({ IdXml: z.string(), ValueXml: z.string() });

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

const BuildingNumberSchema =
  RecordsSchema.Billing.ClientsSchema.InsertClientsSchema.shape.buildingNumber.unwrap().unwrap();

type AccountRow = z.infer<typeof AccountRowSchema>;
type ClientRow = z.infer<typeof ClientRowSchema>;

type ForeignAccount = Migration["Foreign"]["Account"];
type ForeignBalances = Migration["Foreign"]["Balances"];

@ForeignAccounting
export class Banana {
  static create(): Banana {
    return new this();
  }

  get name(): MigrationProvider {
    return MigrationProvider.BANANA;
  }

  getBalancesFilter(): Nullable<ForeignAccountingBalancesFilter> {
    return {
      // By default, the migration doesn't book the balances of the expenses and income, because it was
      // originally implemented for Bexio, whose balances come only from the balance sheet (rest with journal).
      // With Banana, they are booked as well.
      accountTypes: {
        [AccountType.ASSET]: "debit",
        [AccountType.LIABILITY]: "credit",
        [AccountType.EQUITY]: "credit",
        [AccountType.EXPENSE]: "debit",
        [AccountType.INCOME]: "credit",
        [AccountType.CLOSING]: null,
      },
    };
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

        this.#assertGroupsDepth({ visited });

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
      // On the first day of the year, we take what the accounts open with. Later in the year, what they
      // hold on that day, with the expenses and income since the beginning of the year.
      const balances = this.#isOpeningDate({ bytes, validOn })
        ? this.#readOpeningBalances({ bytes })
        : this.#readBalancesOnDate({ bytes, validOn });

      return encodeWithCodecs({
        schema: MigrationSchema.Foreign.ForeignBalancesSchema,
        value: balances,
      });
    });
  }

  async prepareJournal(): Promise<Result<Migration["ForeignEncoded"]["Journal"]>> {
    return { status: "error", err: new Error("The journal of Banana is not supported.") };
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

        this.#assertGroupsDepth({ visited });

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

        const street = cell(row.Street);

        const buildingNumber = nonNullish(street)
          ? BuildingNumberSchema.safeParse(cell(row.BuildingNumber)).data
          : undefined;

        return {
          type: isIndividual ? ClientType.INDIVIDUAL : ClientType.COMPANY,
          name: clientName,
          address: nonNullish(buildingNumber)
            ? street
            : (join(street, row.BuildingNumber) ?? cell(row.POBox)),
          buildingNumber,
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

  #assertGroupsDepth({ visited }: { visited: string[] }) {
    if (visited.length >= BANANA_GROUPS_MAX_DEPTH) {
      throw new Error(`The groups have more than ${BANANA_GROUPS_MAX_DEPTH} levels.`);
    }
  }

  #isOpeningDate({ bytes, validOn }: { bytes: Uint8Array; validOn: Date }): boolean {
    const openingDate = z.iso.date().parse(this.#readFileInfo({ bytes, id: "OpeningDate" }));

    return new Date(openingDate).getTime() === validOn.getTime();
  }

  #readOpeningBalances({ bytes }: { bytes: Uint8Array }): ForeignBalances {
    return this.#readTable({ bytes, name: "Accounts", schema: BalanceRowSchema })
      .filter(({ Account, BClass }) => notEmptyString(Account) && ["1", "2"].includes(BClass))
      .map(({ Account, Opening }) => ({ code: Account, amount: Opening }));
  }

  // The balances of the accounts at the end of each period of the file (e.g. quarter), one column per
  // period with its date as second header, e.g. Balance_3 on 30.06.2026.
  #readBalancesOnDate({ bytes, validOn }: { bytes: Uint8Array; validOn: Date }): ForeignBalances {
    const date = new Intl.DateTimeFormat("de-CH", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }).format(validOn);

    const column = this.#readTableLines({ bytes, name: "AccountsReport" })
      .flatMap((line) => JcsvColumnsSchema.safeParse(line).data?.columns ?? [])
      .find(({ name, header2 }) => /^Balance_\d+$/.test(name) && header2 === date);

    assertNonNullish(column, `The file has no balances on ${date}.`);

    const schema = z
      .looseObject({ Account: z.string(), BClass: z.string() })
      .transform(({ Account, BClass, [column.name]: amount }) => ({ Account, BClass, amount }));

    return this.#readTable({ bytes, name: "AccountsReport", schema })
      .filter(
        ({ Account, BClass }) => notEmptyString(Account) && ["1", "2", "3", "4"].includes(BClass),
      )
      .map(({ Account, amount }) => ({ code: Account, amount: z.number().parse(amount) }));
  }

  #readFileInfo({ bytes, id }: { bytes: Uint8Array; id: string }): Option<string> {
    return this.#readTable({ bytes, name: "FileInfo", schema: FileInfoRowSchema }).find(
      ({ IdXml }) => IdXml === id,
    )?.ValueXml;
  }

  #readTable<T extends z.ZodType>({
    bytes,
    name,
    schema,
  }: {
    bytes: Uint8Array;
    name: string;
    schema: T;
  }): z.output<T>[] {
    const lines = this.#readTableLines({ bytes, name });

    const columnNames = lines
      .map((line) => JcsvColumnNamesSchema.safeParse(line).data?.columnNames)
      .find(nonNullish);

    assertNonNullish(columnNames, `The table ${name} has no column names.`);

    return lines
      .filter((line) => Array.isArray(line))
      .map((line) => {
        const cells = JcsvRowSchema.length(columnNames.length).parse(line);

        return schema.parse(
          Object.fromEntries(columnNames.map((columnName, index) => [columnName, cells[index]])),
        );
      });
  }

  // A JCSV file holds one JSON value per line: the name of a table, then its column names, then its
  // rows as arrays, until the next table.
  #readTableLines({ bytes, name }: { bytes: Uint8Array; name: string }): unknown[] {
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

    return end === -1 ? rest : rest.slice(0, end);
  }
}
