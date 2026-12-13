import { useI18n } from "~/kit/i18n/i18n.context";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import {
  MOCK_CONTRACTS,
  type MockContract,
} from "~/components/payroll/insurances/insurances.mocks";

export const useContractName = () => {
  const { i18n } = useI18n();

  return ({ contribution, code }: MockContract): string => {
    const name = i18n.contributions.organization_contribution[contribution];
    return code === "" ? name : `${name} ${code}`;
  };
};

export const InsuranceSelect = ({
  id,
  value,
  onValueChange,
}: {
  id: string;
  value: string | null;
  onValueChange: (value: string | null) => void;
}) => {
  const contractName = useContractName();

  const items = MOCK_CONTRACTS.map((contract) => ({
    value: contract.id,
    label: contractName(contract),
  }));

  return (
    <Select items={items} value={value} onValueChange={onValueChange} required>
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
