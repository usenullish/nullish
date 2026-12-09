-- This row records a fact (this journal entry is this payslip's issue or payment), never something
-- to edit afterward.
CREATE OR REPLACE FUNCTION payroll.check_payslip_journal_entries_immutable () RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Row % cannot be modified once created', OLD.id;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_journal_entries_immutable
BEFORE UPDATE ON payroll.payslip_journal_entries FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_journal_entries_immutable ();
