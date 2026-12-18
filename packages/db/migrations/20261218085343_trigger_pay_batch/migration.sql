-- An issued batch is paid once its last payslip is paid. The batch is locked first so that two payslips
-- of the batch paid at the same time, in two transactions, do not both see the other one unpaid.
CREATE OR REPLACE FUNCTION payroll.pay_batch () RETURNS TRIGGER AS $$
BEGIN
  PERFORM 1 FROM payroll.batches WHERE id = NEW.batch_id FOR NO KEY UPDATE;

  IF EXISTS (
    SELECT 1 FROM payroll.payslips WHERE batch_id = NEW.batch_id AND status <> 'paid'
  ) THEN
    RETURN NEW;
  END IF;

  UPDATE payroll.batches
  SET status = 'paid'
  WHERE id = NEW.batch_id AND status = 'issued';

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER pay_batch_after_payslip_paid
AFTER UPDATE OF status ON payroll.payslips FOR EACH ROW WHEN (
  OLD.status IS DISTINCT FROM NEW.status
  AND NEW.status = 'paid'
)
EXECUTE FUNCTION payroll.pay_batch ();
