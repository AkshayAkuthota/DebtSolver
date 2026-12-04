import { BinaryHeap } from "./heap.js";

/**
 * Calculates net balances and settles them with a greedy max-heap approach.
 * Positive net balance = person should receive money.
 * Negative net balance = person should pay money.
 *
 * This minimizes the number of transfers for the greedy matching strategy;
 * it is not a guarantee of globally minimum transfers for every possible case.
 */
export function optimizeSettlement(personCount, transactions) {
  if (!Number.isInteger(personCount) || personCount < 1 || personCount > 100) {
    throw new Error("Person count must be an integer between 1 and 100.");
  }

  const balances = Array(personCount).fill(0);

  for (const transaction of transactions) {
    const { from, to, amount } = transaction;

    if (!Number.isInteger(from) || !Number.isInteger(to) ||
        from < 1 || to < 1 || from > personCount || to > personCount ||
        from === to || !Number.isFinite(amount) || amount <= 0) {
      throw new Error("One or more transactions are invalid.");
    }

    // Use cents internally to avoid floating-point currency errors.
    const cents = Math.round(amount * 100);
    balances[from - 1] -= cents;
    balances[to - 1] += cents;
  }

  const creditors = new BinaryHeap();
  const debtors = new BinaryHeap();

  balances.forEach((balance, personIndex) => {
    if (balance > 0) creditors.insert([balance, personIndex]);
    if (balance < 0) debtors.insert([-balance, personIndex]);
  });

  const optimized = [];

  while (!creditors.empty() && !debtors.empty()) {
    const creditor = creditors.extractMax();
    const debtor = debtors.extractMax();
    const amountCents = Math.min(creditor[0], debtor[0]);

    optimized.push({
      from: debtor[1] + 1,
      to: creditor[1] + 1,
      amount: Number((amountCents / 100).toFixed(2))
    });

    creditor[0] -= amountCents;
    debtor[0] -= amountCents;

    if (creditor[0] > 0) creditors.insert(creditor);
    if (debtor[0] > 0) debtors.insert(debtor);
  }

  return {
    balances: balances.map(value => Number((value / 100).toFixed(2))),
    optimized,
    originalCount: transactions.length,
    optimizedCount: optimized.length,
    totalAmount: Number(
      (transactions.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) / 100).toFixed(2)
    )
  };
}
