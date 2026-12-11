-- Every payslip has its aggregates, created with it at zero.
--
-- ⚠️ SECURITY DEFINER: this function runs with full database rights, not the user's, because
-- users can only read payroll.payslip_aggregates.
CREATE OR REPLACE FUNCTION payroll.create_payslip_aggregates () RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO payroll.payslip_aggregates (organization_id, payslip_id)
  VALUES (NEW.organization_id, NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE TRIGGER create_payslip_aggregates
AFTER INSERT ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.create_payslip_aggregates ();
