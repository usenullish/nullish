-- A link between a payslip and a journal entry belongs to the organization of its payslip.
CREATE OR REPLACE FUNCTION payroll.check_payslip_journal_entries_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.payslips WHERE id = NEW.payslip_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.payslips (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.payslip_journal_entries FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_journal_entries_organization ();
