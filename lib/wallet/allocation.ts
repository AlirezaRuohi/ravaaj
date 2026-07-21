export const WALLET_GATEWAY_MIN = 10_000;

export type WalletBalances = {
  cashBalance: number;
  bonusBalance: number;
  reservedCash?: number;
  reservedBonus?: number;
};

export type WalletPaymentPlan = {
  bonusAmount: number;
  cashAmount: number;
  walletAmount: number;
  gatewayAmount: number;
};

function safeAmount(value: number | null | undefined) {
  return Math.max(0, Math.trunc(Number(value) || 0));
}

export function availableWalletBalance(balances: WalletBalances) {
  const cash = Math.max(0, safeAmount(balances.cashBalance) - safeAmount(balances.reservedCash));
  const bonus = Math.max(0, safeAmount(balances.bonusBalance) - safeAmount(balances.reservedBonus));
  return { cash, bonus, total: cash + bonus };
}

export function planWalletPayment(
  totalAmount: number,
  balances: WalletBalances,
  useWallet: boolean,
  minimumGatewayAmount = WALLET_GATEWAY_MIN,
): WalletPaymentPlan {
  const total = safeAmount(totalAmount);
  if (!useWallet || total === 0) {
    return { bonusAmount: 0, cashAmount: 0, walletAmount: 0, gatewayAmount: total };
  }

  const available = availableWalletBalance(balances);
  let walletAmount = Math.min(total, available.total);
  let gatewayAmount = total - walletAmount;

  // درگاه نباید مبلغی کمتر از حداقل خودش دریافت کند. در چنین حالتی بخشی از
  // موجودی کیف پول مصرف نمی‌شود تا سهم درگاه دقیقاً به حداقل مجاز برسد.
  if (gatewayAmount > 0 && gatewayAmount < minimumGatewayAmount) {
    walletAmount = Math.max(0, total - minimumGatewayAmount);
    gatewayAmount = total - walletAmount;
  }

  const bonusAmount = Math.min(available.bonus, walletAmount);
  const cashAmount = Math.min(available.cash, walletAmount - bonusAmount);
  const normalizedWallet = bonusAmount + cashAmount;
  return {
    bonusAmount,
    cashAmount,
    walletAmount: normalizedWallet,
    gatewayAmount: total - normalizedWallet,
  };
}
