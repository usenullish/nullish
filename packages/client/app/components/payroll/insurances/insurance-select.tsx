import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import type { Contract } from "~/context/loaders/contracts";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";

export const InsuranceSelect = ({
  id,
  contracts,
  value,
  onValueChange,
}: {
  id: string;
  contracts: Contract[];
  value: string | null;
  onValueChange: (value: string | null) => void;
}) => {
  const insuranceLabel = useInsuranceLabel();

  const items = contracts.map((contract) => ({
    value: contract.key,
    label: insuranceLabel(contract),
  }));

  return (
    <Select items={items} name="insurance" value={value} onValueChange={onValueChange} required>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map(({ value, label }) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
