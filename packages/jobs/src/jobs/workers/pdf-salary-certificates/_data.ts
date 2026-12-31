import {
  assertNonNullish,
  formatDate,
  formatDecimal,
  isNullish,
  type Nullable,
} from "@usenullish/nullish-common";
import type { I18nLexicon } from "@usenullish/nullish-assets/i18n";
import {
  type DefaultTemplateLanguage,
  SALARY_CERTIFICATE_KIND_BOXES,
  SalaryCertificateBox,
  SalaryCertificateMarker,
} from "@usenullish/nullish-schema/db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Views } from "@usenullish/nullish-schema/views";
import {
  type SalaryCertificateTemplateData,
  SalaryCertificateTemplateDataSchema,
} from "@usenullish/nullish-templates";
import type { EmploymentEntryExit } from "./_helpers/salary-certificates";
import { templateLocale } from "../_utils/format";

type Organization = Records["Core"]["Organizations"]["Select"];
type Contact = SalaryCertificateTemplateData["nullish"]["contact"];
type Employee = Records["Payroll"]["Employees"]["Select"];
type Currency = Records["Core"]["Currencies"]["Select"];
type SalaryCertificateSummary = Composites["SalaryCertificateSummaries"]["Select"];
type Box = Views["Payroll"]["SalaryCertificateBoxes"]["Select"];

export interface PrintableSalaryCertificate extends SalaryCertificateSummary {
  employee: Employee;
  entryExit: EmploymentEntryExit;
  boxes: Box[];
}

export interface PrintableSalaryCertificates {
  organization: Organization;
  contact: Contact;
  currency: Currency;
  certificates: PrintableSalaryCertificate[];
}

// Box 8 sums the boxes 1 to 7, box 11 subtracts the boxes 9 and 10 from it
const GROSS_SALARY_BOXES = [
  SalaryCertificateBox.BOX_1,
  SalaryCertificateBox.BOX_2_1,
  SalaryCertificateBox.BOX_2_2,
  SalaryCertificateBox.BOX_2_3,
  SalaryCertificateBox.BOX_3,
  SalaryCertificateBox.BOX_4,
  SalaryCertificateBox.BOX_5,
  SalaryCertificateBox.BOX_6,
  SalaryCertificateBox.BOX_7,
];

const NET_SALARY_DEDUCTION_BOXES = [
  SalaryCertificateBox.BOX_9,
  SalaryCertificateBox.BOX_10_1,
  SalaryCertificateBox.BOX_10_2,
];

// The form prints the minus sign of these boxes, their amounts are shown positive
const DEDUCTION_BOXES = [...NET_SALARY_DEDUCTION_BOXES, SalaryCertificateBox.BOX_12];

export const buildSalaryCertificatesTemplateData = ({
  language,
  organization,
  contact,
  currency,
  lexicon,
  certificates,
}: {
  language: DefaultTemplateLanguage;
  lexicon: I18nLexicon;
} & PrintableSalaryCertificates): SalaryCertificateTemplateData => {
  const locale = templateLocale({ language, country: organization.country });

  const unit = 10n ** BigInt(currency.decimals);

  // Formular 11 takes whole francs only, rounded half away from zero, e.g. 84'499.50 is 84'500
  const toWholeUnits = (amount: bigint): bigint =>
    amount < 0n ? -((-amount + unit / 2n) / unit) : (amount + unit / 2n) / unit;

  const toAmount = (wholeUnits: bigint): string => {
    const formatted = formatDecimal({
      locale,
      value: wholeUnits.toString(),
      maximumFractionDigits: 0,
    });

    assertNonNullish(
      formatted,
      `Unexpected error while preparing PDF: Amount ${wholeUnits} cannot be formatted.`,
    );

    return formatted;
  };

  const countryNames = new Intl.DisplayNames([language], { type: "region" });

  const toCountry = (code: Organization["country"] | Employee["country"]) =>
    isNullish(code) ? null : { code, name: countryNames.of(code) };

  const wageTypeNames = new Map(Object.entries(lexicon.payroll.wage_types));

  const toCertificate = ({
    certificate,
    attributes,
    employee,
    entryExit,
    boxes,
  }: PrintableSalaryCertificate) => {
    // The totals add up the rounded boxes, so that box 8 and 11 match what the form shows
    const amounts = new Map(boxes.map(({ box, amount }) => [box, toWholeUnits(amount)]));

    const sumBoxes = (boxesToSum: SalaryCertificateBox[]): bigint =>
      boxesToSum.reduce((sum, box) => sum + (amounts.get(box) ?? 0n), 0n);

    const grossSalary = sumBoxes(GROSS_SALARY_BOXES);
    const netSalary = grossSalary + sumBoxes(NET_SALARY_DEDUCTION_BOXES);

    const toBoxAmount = (box: SalaryCertificateBox): Nullable<string> => {
      const amount = amounts.get(box);

      if (isNullish(amount)) {
        return null;
      }

      return toAmount(DEDUCTION_BOXES.includes(box) ? -amount : amount);
    };

    const toKind = (kindBox: SalaryCertificateBox): Nullable<string> => {
      const wageTypes = boxes.find(({ box }) => box === kindBox)?.wageTypes;

      if (isNullish(wageTypes)) {
        return null;
      }

      const names = wageTypes
        .toSorted((a, b) => a.code.localeCompare(b.code))
        .map(({ code, name }) => name ?? wageTypeNames.get(code) ?? code);

      return [...new Set(names)].join(", ");
    };

    const markers = attributes?.markers ?? [];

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
        bornOn: formatDate({ locale, date: employee.bornOn }),
      },
      year: certificate.year,
      status: certificate.status,
      startOn: formatDate({ locale, date: entryExit.entryOn }),
      endOn: formatDate({ locale, date: entryExit.exitOn }),
      issuedOn: formatDate({ locale, date: certificate.updatedAt }),
      freeTransport: markers.includes(SalaryCertificateMarker.FREE_TRANSPORT),
      canteenMeals: markers.includes(SalaryCertificateMarker.CANTEEN_MEALS),
      standardExpenses: markers.includes(SalaryCertificateMarker.STANDARD_EXPENSES),
      boxes: Object.fromEntries(
        Object.values(SalaryCertificateBox).map((box) => [box, toBoxAmount(box)]),
      ),
      kinds: Object.fromEntries(SALARY_CERTIFICATE_KIND_BOXES.map((box) => [box, toKind(box)])),
      grossSalary: toAmount(grossSalary),
      netSalary: toAmount(netSalary),
      otherBenefits: attributes?.otherBenefits ?? null,
      remarks: attributes?.remarks ?? null,
    };
  };

  return SalaryCertificateTemplateDataSchema.parse({
    nullish: {
      organization: {
        name: organization.name,
        careOf: organization.careOf,
        address: organization.address,
        buildingNumber: organization.buildingNumber,
        postalCode: organization.postalCode,
        city: organization.city,
        country: toCountry(organization.country),
      },
      contact,
      certificates: certificates.map(toCertificate),
    },
  });
};
