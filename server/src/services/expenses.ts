export interface SplitEntry {
  member: string;
  amount: number;
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: string;
  total_amount: number;
  paid_by: string;
  split_type: string;
  splits: SplitEntry[];
  settled: number;
}

export interface BalanceSummary {
  member: string;
  paid: number;
  share: number;
  netBalance: number; // positive = owed money, negative = owes money
}

export interface SettlementTransfer {
  from: string;
  to: string;
  amount: number;
}

export function computeEqualSplits(totalAmount: number, members: string[]): SplitEntry[] {
  if (members.length === 0) return [];
  const base = Math.floor(totalAmount / members.length);
  let remainder = totalAmount - base * members.length;

  return members.map((member) => {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder--;
    return { member, amount: base + extra };
  });
}

export function computeHouseholdBalances(expenses: ExpenseRecord[]): {
  balances: BalanceSummary[];
  settlements: SettlementTransfer[];
  categoryTotals: Record<string, number>;
  totalSpent: number;
} {
  const paidMap = new Map<string, number>();
  const shareMap = new Map<string, number>();
  const categoryTotals: Record<string, number> = {};
  let totalSpent = 0;

  for (const exp of expenses) {
    totalSpent += exp.total_amount;
    categoryTotals[exp.category] = (categoryTotals[exp.category] || 0) + exp.total_amount;

    if (exp.settled) continue;

    paidMap.set(exp.paid_by, (paidMap.get(exp.paid_by) || 0) + exp.total_amount);
    for (const s of exp.splits) {
      shareMap.set(s.member, (shareMap.get(s.member) || 0) + s.amount);
    }
  }

  const allMembers = Array.from(new Set([...paidMap.keys(), ...shareMap.keys()])).sort();
  const balances: BalanceSummary[] = allMembers.map((member) => {
    const paid = paidMap.get(member) || 0;
    const share = shareMap.get(member) || 0;
    return {
      member,
      paid,
      share,
      netBalance: paid - share
    };
  });

  // Greedy minimum-transfer debt simplification
  const creditors = balances
    .filter((b) => b.netBalance > 0)
    .map((b) => ({ member: b.member, amount: b.netBalance }))
    .sort((a, b) => b.amount - a.amount);

  const debtors = balances
    .filter((b) => b.netBalance < 0)
    .map((b) => ({ member: b.member, amount: -b.netBalance }))
    .sort((a, b) => b.amount - a.amount);

  const settlements: SettlementTransfer[] = [];
  let ci = 0;
  let di = 0;
  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci];
    const d = debtors[di];
    const transfer = Math.min(c.amount, d.amount);
    if (transfer > 0) {
      settlements.push({
        from: d.member,
        to: c.member,
        amount: Math.round(transfer)
      });
    }
    c.amount -= transfer;
    d.amount -= transfer;
    if (c.amount <= 0) ci++;
    if (d.amount <= 0) di++;
  }

  return { balances, settlements, categoryTotals, totalSpent };
}
