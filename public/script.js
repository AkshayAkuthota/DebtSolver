const $ = (id) => document.getElementById(id);
const state = { personCount: 0, transactions: [], result: null, originalNetwork: null, optimizedNetwork: null };

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2
}).format(Number(value));

function showError(message) { alert(message); }

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function createNetwork(elementId) {
  const container = $(elementId);
  const options = {
    autoResize: true,
    physics: { stabilization: true },
    nodes: { shape: "dot", size: 22, font: { color: "#17384b", size: 14 }, color: { background: "#a3ffb6", border: "#087f5b" } },
    edges: { arrows: { to: { enabled: true, scaleFactor: 0.8 } }, font: { size: 14, align: "middle" }, color: { color: "#477184" }, smooth: { type: "dynamic" } },
    interaction: { hover: true }
  };
  return new vis.Network(container, { nodes: [], edges: [] }, options);
}

function graphData(transactions) {
  const nodes = Array.from({ length: state.personCount }, (_, i) => ({ id: i + 1, label: `Person ${i + 1}` }));
  const edges = transactions.map((t, i) => ({
    id: `${i}-${t.from}-${t.to}`,
    from: t.from, to: t.to, label: money(t.amount)
  }));
  return { nodes, edges };
}

$("createPersons").addEventListener("click", () => {
  const count = Number.parseInt($("numPersons").value, 10);
  if (!Number.isInteger(count) || count < 1 || count > 100) {
    return showError("Enter a whole number of persons between 1 and 100.");
  }
  state.personCount = count;
  state.transactions = [];
  state.result = null;
  $("transactionPanel").hidden = false;
  $("resultsPanel").hidden = true;
  $("transactionsTable").querySelector("tbody").innerHTML = "";
  $("peopleStat").textContent = count;
  $("originalStat").textContent = "0";
  $("optimizedStat").textContent = "—";
  $("totalStat").textContent = "—";
});

$("addTransaction").addEventListener("click", () => {
  const from = Number.parseInt($("fromPerson").value, 10);
  const to = Number.parseInt($("toPerson").value, 10);
  const amount = Number($("amount").value);

  if (!Number.isInteger(from) || !Number.isInteger(to) ||
      from < 1 || to < 1 || from > state.personCount || to > state.personCount ||
      from === to || !Number.isFinite(amount) || amount <= 0) {
    return showError(`Enter valid person IDs (1–${state.personCount}) and an amount greater than zero.`);
  }

  // Combine repeated transactions with the same direction.
  const existing = state.transactions.find(t => t.from === from && t.to === to);
  if (existing) existing.amount = Number((existing.amount + amount).toFixed(2));
  else state.transactions.push({ from, to, amount: Number(amount.toFixed(2)) });

  $("fromPerson").value = "";
  $("toPerson").value = "";
  $("amount").value = "";
  renderTransactions();
  state.result = null;
  $("resultsPanel").hidden = true;
});

function renderTransactions() {
  const tbody = $("transactionsTable").querySelector("tbody");
  tbody.innerHTML = "";
  state.transactions.forEach((transaction, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>Person ${transaction.from}</td>
      <td>Person ${transaction.to}</td>
      <td>${money(transaction.amount)}</td>
      <td><button class="btn btn-sm btn-outline-danger" data-remove="${index}" aria-label="Remove transaction"><i class="fa-solid fa-trash"></i></button></td>`;
    tbody.appendChild(row);
  });
  $("originalStat").textContent = state.transactions.length;
}

$("transactionsTable").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  state.transactions.splice(Number(button.dataset.remove), 1);
  renderTransactions();
  state.result = null;
  $("resultsPanel").hidden = true;
});

$("generateGraph").addEventListener("click", () => {
  if (!state.transactions.length) return showError("Add at least one transaction first.");
  $("resultsPanel").hidden = false;
  if (!state.originalNetwork) state.originalNetwork = createNetwork("mynetwork");
  state.originalNetwork.setData(graphData(state.transactions));
  $("mynetwork2").innerHTML = '<div class="graph-empty">Optimize the settlement to see the simplified graph.</div>';
});

$("solve").addEventListener("click", async () => {
  if (!state.personCount || !state.transactions.length) return showError("Create persons and add at least one transaction first.");
  try {
    state.result = await api("/api/settle", {
      method: "POST",
      body: JSON.stringify({ personCount: state.personCount, transactions: state.transactions })
    });
    renderResults();
  } catch (error) {
    showError(error.message);
  }
});

function renderResults() {
  $("resultsPanel").hidden = false;
  if (!state.originalNetwork) state.originalNetwork = createNetwork("mynetwork");
  if (!state.optimizedNetwork) state.optimizedNetwork = createNetwork("mynetwork2");

  state.originalNetwork.setData(graphData(state.transactions));
  state.optimizedNetwork.setData(graphData(state.result.optimized));

  $("peopleStat").textContent = state.personCount;
  $("originalStat").textContent = state.result.originalCount;
  $("optimizedStat").textContent = state.result.optimizedCount;
  $("totalStat").textContent = money(state.result.totalAmount);

  $("balancesList").innerHTML = "";
  state.result.balances.forEach((balance, index) => {
    const item = document.createElement("div");
    item.className = "balance-item";
    const meaning = balance > 0 ? "Should receive" : balance < 0 ? "Should pay" : "Settled";
    const value = balance === 0 ? money(0) : money(Math.abs(balance));
    item.innerHTML = `<span>Person ${index + 1} · ${meaning}</span><strong class="${balance > 0 ? "positive" : balance < 0 ? "negative" : ""}">${value}</strong>`;
    $("balancesList").appendChild(item);
  });

  $("optimizedTable").innerHTML = "";
  state.result.optimized.forEach(transaction => {
    const row = document.createElement("tr");
    row.innerHTML = `<td>Person ${transaction.from}</td><td>Person ${transaction.to}</td><td><strong>${money(transaction.amount)}</strong></td>`;
    $("optimizedTable").appendChild(row);
  });
  $("aiAnswer").textContent = "Ask the AI assistant to explain this settlement, or request a useful observation.";
}

$("askAI").addEventListener("click", async () => {
  if (!state.result) return showError("Optimize a settlement first.");
  $("aiAnswer").textContent = "Thinking…";
  $("askAI").disabled = true;
  try {
    const data = await api("/api/ai/insights", {
      method: "POST",
      body: JSON.stringify({
        personCount: state.personCount,
        transactions: state.transactions,
        result: state.result,
        question: $("aiQuestion").value.trim()
      })
    });
    $("aiAnswer").textContent = data.answer;
  } catch (error) {
    $("aiAnswer").textContent = error.message;
  } finally {
    $("askAI").disabled = false;
  }
});

$("saveHistory").addEventListener("click", async () => {
  if (!state.result) return showError("Optimize a settlement first.");
  const title = prompt("Give this settlement a name:", "Friends trip settlement");
  if (title === null) return;
  try {
    const saved = await api("/api/history", {
      method: "POST",
      body: JSON.stringify({
        title, personCount: state.personCount,
        transactions: state.transactions, optimized: state.result.optimized
      })
    });
    alert(`Saved settlement #${saved.id}.`);
    loadHistory();
  } catch (error) {
    showError(error.message);
  }
});

async function loadHistory() {
  try {
    const records = await api("/api/history");
    const list = $("historyList");
    list.innerHTML = "";
    if (!records.length) {
      list.textContent = "No saved settlements yet.";
      return;
    }
    records.forEach(record => {
      const item = document.createElement("div");
      item.className = "history-item";
      const date = new Date(record.created_at).toLocaleString();
      item.innerHTML = `<div><strong>${escapeHtml(record.title)}</strong><br><small>${date} · ${record.person_count} people · ${record.original_transaction_count} → ${record.optimized_transaction_count} payments</small></div><strong>${money(record.total_amount)}</strong>`;
      list.appendChild(item);
    });
  } catch (error) {
    $("historyList").textContent = error.message;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

$("refreshHistory").addEventListener("click", loadHistory);

$("downloadReport").addEventListener("click", () => {
  if (!state.result) return showError("Optimize a settlement first.");
  const lines = [
    "DebtSolver Settlement Report",
    `People: ${state.personCount}`,
    `Total amount: ${money(state.result.totalAmount)}`,
    `Original transactions: ${state.result.originalCount}`,
    `Optimized transactions: ${state.result.optimizedCount}`,
    "",
    "Optimized payment plan:",
    ...state.result.optimized.map(t => `Person ${t.from} pays Person ${t.to}: ${money(t.amount)}`)
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "debtsolver-report.txt";
  link.click();
  URL.revokeObjectURL(url);
});

$("reset").addEventListener("click", () => {
  state.personCount = 0;
  state.transactions = [];
  state.result = null;
  $("numPersons").value = "";
  $("fromPerson").value = "";
  $("toPerson").value = "";
  $("amount").value = "";
  $("transactionPanel").hidden = true;
  $("resultsPanel").hidden = true;
  $("peopleStat").textContent = "—";
  $("originalStat").textContent = "—";
  $("optimizedStat").textContent = "—";
  $("totalStat").textContent = "—";
  $("transactionsTable").querySelector("tbody").innerHTML = "";
  if (state.originalNetwork) state.originalNetwork.setData({ nodes: [], edges: [] });
  if (state.optimizedNetwork) state.optimizedNetwork.setData({ nodes: [], edges: [] });
});

loadHistory();
