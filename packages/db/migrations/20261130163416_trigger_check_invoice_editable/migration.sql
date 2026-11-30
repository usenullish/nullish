-- An invoice is only editable while it is a draft. Once finalized (open/paid/uncollectible/void), its
-- journal entry is booked and what it was booked with cannot change anymore. Only its status does.
CREATE OR REPLACE FUNCTION billing.check_invoice_editable () RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status != 'draft' AND (
    NEW.issue_on IS DISTINCT FROM OLD.issue_on
    OR NEW.due_on IS DISTINCT FROM OLD.due_on
    OR NEW.vat_rate_id IS DISTINCT FROM OLD.vat_rate_id
    OR NEW.currency IS DISTINCT FROM OLD.currency
    OR NEW.exchange_rate IS DISTINCT FROM OLD.exchange_rate
    OR NEW.income_account_id IS DISTINCT FROM OLD.income_account_id
  ) THEN
    RAISE EXCEPTION 'Invoice % is % and cannot be modified', OLD.id, OLD.status
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_invoice_editable
BEFORE UPDATE ON billing.invoices FOR EACH ROW
EXECUTE FUNCTION billing.check_invoice_editable ();
