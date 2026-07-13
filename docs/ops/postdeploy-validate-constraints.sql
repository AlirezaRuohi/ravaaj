-- Run after the pre-deployment audit is clean and the migration has completed.
-- PostgreSQL validates existing rows while the constraints already protect all
-- new/updated rows. Prefer a maintenance window on a large production dataset.

BEGIN;

ALTER TABLE payments VALIDATE CONSTRAINT payments_single_payable_target;
ALTER TABLE campaigns VALIDATE CONSTRAINT campaigns_lifecycle_status_valid;
ALTER TABLE campaigns VALIDATE CONSTRAINT campaigns_funding_model_valid;
ALTER TABLE campaign_orders VALIDATE CONSTRAINT campaign_orders_fulfillment_status_valid;
ALTER TABLE campaign_settlements VALIDATE CONSTRAINT campaign_settlements_status_valid;
ALTER TABLE campaign_stop_requests VALIDATE CONSTRAINT campaign_stop_requests_status_valid;
ALTER TABLE campaign_stop_requests VALIDATE CONSTRAINT campaign_stop_requests_refund_decision_valid;
ALTER TABLE campaigns VALIDATE CONSTRAINT campaigns_payment_only_when_active;
ALTER TABLE campaign_settlements VALIDATE CONSTRAINT campaign_settlements_settled_requires_reference;
ALTER TABLE campaign_stop_requests VALIDATE CONSTRAINT campaign_stop_requests_approved_has_final_financial_decision;
ALTER TABLE admin_records VALIDATE CONSTRAINT admin_records_approval_shape_valid;

COMMIT;
