-- Keep the database invariant aligned with the fulfillment state machine.
-- The previous constraint predated pickup and donation terminal states and
-- rejected successful open-support orders with SQLSTATE 23514.
ALTER TABLE "campaign_orders"
  DROP CONSTRAINT IF EXISTS "campaign_orders_fulfillment_status_valid";

ALTER TABLE "campaign_orders"
  ADD CONSTRAINT "campaign_orders_fulfillment_status_valid"
  CHECK (
    "fulfillmentStatus" IN (
      'pending_preparation',
      'ready_to_ship',
      'shipped',
      'delivered',
      'returned',
      'canceled',
      'digital_ready',
      'digital_delivered',
      'service_scheduled',
      'service_completed',
      'ready_for_pickup',
      'picked_up',
      'no_fulfillment_required'
    )
  ) NOT VALID;
