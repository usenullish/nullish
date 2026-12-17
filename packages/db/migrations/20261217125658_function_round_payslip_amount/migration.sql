-- Rounds an amount of a payslip, in the smallest unit of its currency, half away from zero
-- (commercial rounding). A payslip in the base currency of the organization is rounded as its
-- payroll settings say, e.g. to five units for 5 Rappen (Swissdec ELM 6.0.1, Kap. 5.1.1 Rundung). A
-- payslip in another currency is only rounded to the unit, since the rounding of the settings is
-- stated in the base currency.
CREATE OR REPLACE FUNCTION payroll.round_payslip_amount (p_payslip_id uuid, p_amount numeric) RETURNS bigint AS $$
DECLARE
v_currency text;
v_base_currency text;
v_rounding core.rounding;
BEGIN
SELECT p.currency, a.base_currency, s.rounding
INTO v_currency, v_base_currency, v_rounding
FROM payroll.payslips p
         JOIN core.accounting_settings a ON a.organization_id = p.organization_id
         JOIN core.payroll_settings s ON s.organization_id = p.organization_id
WHERE p.id = p_payslip_id;

IF v_currency IS NULL THEN
    RAISE EXCEPTION 'Payslip, accounting or payroll settings not found for payslip %', p_payslip_id;
END IF;

  IF v_currency = v_base_currency AND v_rounding = 'five_units' THEN
    RETURN round(p_amount / 5) * 5;
END IF;

RETURN round(p_amount);
END;
$$ LANGUAGE plpgsql;
