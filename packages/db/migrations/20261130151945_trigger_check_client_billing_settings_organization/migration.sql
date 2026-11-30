-- The billing settings of a client belong to the organization of the client. Since a client never changes
-- organization (see check_organization_immutable), this also keeps the organization of the settings
-- immutable.
CREATE OR REPLACE FUNCTION billing.check_client_billing_settings_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM billing.clients WHERE id = NEW.client_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent billing.clients (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON billing.client_billing_settings FOR EACH ROW
EXECUTE FUNCTION billing.check_client_billing_settings_organization ();
