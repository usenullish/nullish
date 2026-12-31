import {
  assertNonNullish,
  formatDate,
  formatDecimal,
  formatIban,
  isNullish,
  type Nullable,
} from "@usenullish/nullish-common";
import type { I18nLexicon } from "@usenullish/nullish-assets/i18n";
import {
  IndividualContribution,
  OrganizationContribution,
  QUANTITY_DECIMALS,
  CONTRIBUTION_RATE_DECIMALS,
  StatutoryContribution,
  WageTypeKind,
} from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Views } from "@usenullish/nullish-schema/views";
import { type PayslipTemplateData, PayslipTemplateDataSchema } from "@usenullish/nullish-templates";
import { formatTemplateAmount, templateLocale } from "../_utils/format";

type Organization = Records["Core"]["Organizations"]["Select"];
type Employee = Records["Payroll"]["Employees"]["Select"];
type Currency = Records["Core"]["Currencies"]["Select"];
type TemplateContent = Records["Core"]["TemplateContents"]["Select"];
type Contribution = Views["Payroll"]["PayslipContributions"]["Select"];

export interface PrintablePayslipLine {
  line: Records["Payroll"]["PayslipLines"]["Select"];
  wageType: Records["Payroll"]["WageTypes"]["Select"];
}

export interface PrintablePayslip {
  payslip: Records["Payroll"]["Payslips"]["Select"];
  aggregates: Records["Payroll"]["PayslipAggregates"]["Select"];
  employee: Employee;
  bankRelation: Nullable<Records["Payroll"]["EmployeeBankRelations"]["Select"]>;
  currency: Currency;
  lines: PrintablePayslipLine[];
  contributions: Contribution[];
}

export interface PrintablePayslips {
  organization: Organization;
  payslips: PrintablePayslip[];
}

// The order the deductions are printed in: AHV, ALV, then the insurances and the BVG
const CONTRIBUTIONS: string[] = [
  ...Object.values(StatutoryContribution),
  ...Object.values(OrganizationContribution),
  ...Object.values(IndividualContribution),
];

const coversWholeMonth = ({
  startOn,
  endOn,
}: Pick<PrintablePayslip["payslip"], "startOn" | "endOn">): boolean => {
  const lastDayOfMonth = Date.UTC(startOn.getUTCFullYear(), startOn.getUTCMonth() + 1, 0);

  return startOn.getUTCDate() === 1 && endOn.getTime() === lastDayOfMonth;
};

export const buildPayslipsTemplateData = ({
  language,
  organization,
  lexicon,
  payslips,
}: {
  language: TemplateContent["language"];
  lexicon: I18nLexicon;
} & PrintablePayslips): PayslipTemplateData => {
  const locale = templateLocale({ language, country: organization.country });

  const toDecimal = (
    args: Pick<Parameters<typeof formatDecimal>[0], "value" | "maximumFractionDigits">,
  ): string => {
    const formatted = formatDecimal({ locale, ...args });

    assertNonNullish(
      formatted,
      `Unexpected error while preparing PDF: Value ${args.value} cannot be formatted.`,
    );

    return formatted;
  };

  const countryNames = new Intl.DisplayNames([language], { type: "region" });

  const toCountry = (code: Organization["country"] | Employee["country"]) =>
    isNullish(code) ? null : { code, name: countryNames.of(code) };

  const toMonth = (date: Date): string =>
    new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);

  const wageTypeNames = new Map(Object.entries(lexicon.payroll.wage_types));
  const contributionNames = new Map(Object.entries(lexicon.payroll.contributions));

  const toPayslip = ({
    payslip,
    aggregates,
    employee,
    bankRelation,
    currency,
    lines,
    contributions,
  }: PrintablePayslip) => {
    const toAmount = (amount: bigint): string => formatTemplateAmount({ locale, amount, currency });

    const toLine = ({ line, wageType: { code, name, kind } }: PrintablePayslipLine) => ({
      name: name ?? wageTypeNames.get(code) ?? code,
      quantity: toDecimal({ value: `${line.quantity}`, maximumFractionDigits: QUANTITY_DECIMALS }),
      unitPrice: toAmount(line.unitPrice),
      amount: toAmount(kind === WageTypeKind.DEDUCTION ? -line.amount : line.amount),
    });

    const toDeduction = ({ contribution, base, rate, amount }: Contribution) => ({
      name: contributionNames.get(contribution) ?? contribution,
      base: isNullish(base) ? null : toAmount(base),
      rate: isNullish(rate)
        ? null
        : `${toDecimal({ value: `${rate}`, maximumFractionDigits: CONTRIBUTION_RATE_DECIMALS })} %`,
      amount: toAmount(-amount),
    });

    const sortedLines = lines.toSorted((a, b) => a.wageType.code.localeCompare(b.wageType.code));

    const sortedContributions = contributions.toSorted(
      (a, b) => CONTRIBUTIONS.indexOf(a.contribution) - CONTRIBUTIONS.indexOf(b.contribution),
    );

    const deductions = contributions.reduce((sum, { amount }) => sum + amount, 0n);

    return {
      employee: {
        firstName: employee.firstName,
        lastName: employee.lastName,
        socialInsuranceNumber: employee.socialInsuranceNumber,
        careOf: employee.careOf,
        address: employee.address,
        buildingNumber: employee.buildingNumber,
        postalCode: employee.postalCode,
        city: employee.city,
        country: toCountry(employee.country),
        iban: isNullish(bankRelation) ? null : formatIban(bankRelation.iban),
      },
      status: payslip.status,
      month: coversWholeMonth(payslip) ? toMonth(payslip.startOn) : null,
      startOn: formatDate({ locale, date: payslip.startOn }),
      endOn: formatDate({ locale, date: payslip.endOn }),
      currency: payslip.currency,
      gross: toAmount(aggregates.grossAmount),
      totalDeductions: toAmount(-deductions),
      net: toAmount(aggregates.grossAmount - deductions),
      toPay: toAmount(aggregates.toPayAmount),
      lines: sortedLines.filter(({ wageType: { inGrossSalary } }) => inGrossSalary).map(toLine),
      deductions: sortedContributions.map(toDeduction),
      otherLines: sortedLines
        .filter(({ wageType: { inGrossSalary } }) => !inGrossSalary)
        .map(toLine),
    };
  };

  return PayslipTemplateDataSchema.parse({
    nullish: {
      organization: {
        name: organization.name,
        careOf: organization.careOf,
        address: organization.address,
        buildingNumber: organization.buildingNumber,
        postalCode: organization.postalCode,
        city: organization.city,
        country: toCountry(organization.country),
        email: organization.email,
        phone: organization.phone,
        website: organization.website,
      },
      payslips: payslips.map(toPayslip),
    },
  });
};
