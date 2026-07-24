-- Keep the current internal adapter available for end-to-end development,
-- but present it through the same provider-neutral registry used by future
-- bank gateways. Provider and mode remain internal implementation details.
UPDATE "payment_gateways"
SET
  "displayName" = 'درگاه پرداخت رواج',
  "description" = 'پرداخت امن از طریق درگاه انتخاب‌شده',
  "metadata" = COALESCE("metadata", '{}'::jsonb)
    || '{"brand":"ravaj","adapterReady":true,"publicModeLabel":null}'::jsonb,
  "accessMode" = 'authenticated',
  "active" = TRUE,
  "updatedAt" = NOW()
WHERE "provider" = 'demo'
   OR "key" = 'ravaj-demo';
