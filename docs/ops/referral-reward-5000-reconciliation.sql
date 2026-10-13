-- Manual, idempotent reconciliation of historical successful referral rewards to 5,000 toman.
-- Do not edit original wallet_transactions: the wallet ledger is append-only.
-- Run only after the new REFERRAL_REWARD = 5000 release is live.
DO $reconcile$
DECLARE
  award record;
  wallet record;
  reduction integer;
  adjustment_key text;
BEGIN
  FOR award IN
    SELECT t.id AS award_id, t."userId" AS user_id, t."referenceId" AS invitee_id, t.amount AS original_amount
    FROM public.wallet_transactions t
    WHERE t.type = 'referral_reward'
      AND t.direction = 'credit'
      AND t.bucket = 'bonus'
      AND t.status = 'completed'
      AND t.amount > 5000
    ORDER BY t."userId", t.id
  LOOP
    adjustment_key := 'referral-5000-reconciliation:' || award.award_id;
    PERFORM pg_advisory_xact_lock(hashtext('wallet:' || award.user_id));

    IF EXISTS (
      SELECT 1 FROM public.wallet_transactions
      WHERE "idempotencyKey" = adjustment_key
    ) THEN
      CONTINUE;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = award.invitee_id AND u."referredById" = award.user_id
        AND u."profileCompleted" = true
    ) THEN
      RAISE EXCEPTION 'Referral reward % has no matching completed invitee', award.award_id;
    END IF;

    SELECT wa.id, wa."cashBalance", wa."bonusBalance", wa."reservedCash", wa."reservedBonus"
      INTO wallet
      FROM public.wallet_accounts wa
      WHERE wa."userId" = award.user_id
      FOR UPDATE;

    reduction := award.original_amount - 5000;
    IF wallet.id IS NULL OR wallet."bonusBalance" - wallet."reservedBonus" < reduction THEN
      RAISE EXCEPTION 'Insufficient available bonus balance to reconcile referral award %', award.award_id;
    END IF;

    UPDATE public.wallet_accounts
      SET "bonusBalance" = "bonusBalance" - reduction,
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE id = wallet.id;

    INSERT INTO public.wallet_transactions (
      id, "walletAccountId", "userId", type, bucket, direction, amount, status,
      "referenceType", "referenceId", "idempotencyKey", "cashBalanceAfter",
      "bonusBalanceAfter", "reservedCashAfter", "reservedBonusAfter", description, metadata
    ) VALUES (
      gen_random_uuid()::text, wallet.id, award.user_id,
      'admin_adjustment', 'bonus', 'debit', reduction, 'completed',
      'referral_reward', award.award_id, adjustment_key, wallet."cashBalance",
      wallet."bonusBalance" - reduction, wallet."reservedCash", wallet."reservedBonus",
      'اصلاح اعتبار دعوت موفق قبلی مطابق پاداش ۵٬۰۰۰ تومانی',
      jsonb_build_object(
        'policy', 'referral_reward_5000',
        'originalAwardId', award.award_id,
        'originalAmount', award.original_amount,
        'adjustedAmount', 5000,
        'requestedDelta', -reduction
      )
    );
  END LOOP;
END;
$reconcile$;
