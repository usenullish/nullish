-- A change to a line or a contribution recomputes the aggregates of its payslip. An update only
-- does when it changes what is summed: the amount, the wage type of a line, the payer of a
-- contribution or the payslip.
CREATE OR REPLACE FUNCTION payroll.refresh_payslip_aggregates () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM payroll.compute_payslip_aggregates(OLD.payslip_id);
  END IF;

  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.payslip_id IS DISTINCT FROM OLD.payslip_id) THEN
    PERFORM payroll.compute_payslip_aggregates(NEW.payslip_id);
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER refresh_payslip_aggregates
AFTER INSERT OR DELETE ON payroll.lines FOR EACH ROW
EXECUTE FUNCTION payroll.refresh_payslip_aggregates ();

CREATE TRIGGER refresh_payslip_aggregates_on_update
AFTER UPDATE ON payroll.lines FOR EACH ROW WHEN (
  OLD.amount IS DISTINCT FROM NEW.amount
  OR OLD.wage_type_id IS DISTINCT FROM NEW.wage_type_id
  OR OLD.payslip_id IS DISTINCT FROM NEW.payslip_id
)
EXECUTE FUNCTION payroll.refresh_payslip_aggregates ();

CREATE TRIGGER refresh_payslip_aggregates
AFTER INSERT OR DELETE ON payroll.statutory_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.refresh_payslip_aggregates ();

CREATE TRIGGER refresh_payslip_aggregates_on_update
AFTER UPDATE ON payroll.statutory_contributions FOR EACH ROW WHEN (
  OLD.amount IS DISTINCT FROM NEW.amount
  OR OLD.payer IS DISTINCT FROM NEW.payer
  OR OLD.payslip_id IS DISTINCT FROM NEW.payslip_id
)
EXECUTE FUNCTION payroll.refresh_payslip_aggregates ();

CREATE TRIGGER refresh_payslip_aggregates
AFTER INSERT OR DELETE ON payroll.organization_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.refresh_payslip_aggregates ();

CREATE TRIGGER refresh_payslip_aggregates_on_update
AFTER UPDATE ON payroll.organization_contributions FOR EACH ROW WHEN (
  OLD.amount IS DISTINCT FROM NEW.amount
  OR OLD.payer IS DISTINCT FROM NEW.payer
  OR OLD.payslip_id IS DISTINCT FROM NEW.payslip_id
)
EXECUTE FUNCTION payroll.refresh_payslip_aggregates ();

CREATE TRIGGER refresh_payslip_aggregates
AFTER INSERT OR DELETE ON payroll.individual_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.refresh_payslip_aggregates ();

CREATE TRIGGER refresh_payslip_aggregates_on_update
AFTER UPDATE ON payroll.individual_contributions FOR EACH ROW WHEN (
  OLD.amount IS DISTINCT FROM NEW.amount
  OR OLD.payer IS DISTINCT FROM NEW.payer
  OR OLD.payslip_id IS DISTINCT FROM NEW.payslip_id
)
EXECUTE FUNCTION payroll.refresh_payslip_aggregates ();
