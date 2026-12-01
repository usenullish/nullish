-- An invoice belongs to the organization of its client. Since a client never changes organization (see
-- check_organization_immutable), this also keeps the organization of the invoice immutable.
CREATE OR REPLACE FUNCTION billing.check_invoices_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM billing.clients WHERE id = NEW.client_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent billing.clients (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE OF organization_id, client_id ON billing.invoices FOR EACH ROW
EXECUTE FUNCTION billing.check_invoices_organization ();
