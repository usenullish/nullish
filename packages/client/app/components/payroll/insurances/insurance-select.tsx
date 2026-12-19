import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import type { InsuranceWithRates } from "~/context/form/update-insurances.form";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const InsuranceSelect = ({
  id,
  insurances,
  value,
  onValueChange,
}: {
  id: string;
  insurances: InsuranceWithRates[];
  value: string | null;
  onValueChange: (value: string | null) => void;
}) => {
  const insuranceLabel = useInsuranceLabel();

  const items = insurances.map((insurance) => ({
    value: insurance.key,
    label: insuranceLabel(insurance),
  }));

  return (
    <Select items={items} name="insurance" value={value} onValueChange={onValueChange} required>
      <SelectTrigger id={id} className="w-full" {...testId(testIds.insurances.selectionInsurance)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map(({ value, label }) => (
          <SelectItem
            key={value}
            value={value}
            {...testId(`${testIds.insurances.selectionInsurance}-${value}`)}
          >
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
