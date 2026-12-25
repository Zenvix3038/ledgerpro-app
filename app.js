const STORAGE_KEY = 'ledgerpro_data_v1';

const CATEGORIES = {
  income: ['Salary', 'Business', 'Freelance', 'Interest', 'Gift', 'Other Income'],
  expense: ['Food', 'Transport', 'Bills', 'Shopping', 'Health', 'Rent', 'Other Expense'],
};

const defaultState = {
  accounts: [
    { id: 'cash', name: 'Cash in Hand', type: 'cash', opening: 0 },
    { id: 'bank-1', name: 'Main Bank Account', type: 'bank', opening: 0 },
  ],
  transactions: [],
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    if (!parsed.accounts || !parsed.transactions) return structuredClone(defaultState);
    return parsed;
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();
let currentType = 'income';

function formatINR(amount) {
  const num = Number(amount) || 0;
  return '₹' + num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getAccountById(id) {
  return state.accounts.find((a) => a.id === id);
}

function calculateBalances() {
  const balances = {};
  state.accounts.forEach((a) => {
    balances[a.id] = Number(a.opening) || 0;
  });

  state.transactions.forEach((tx) => {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') {
      if (balances[tx.fromAccount] !== undefined) balances[tx.fromAccount] += amt;
    } else if (tx.type === 'expense') {
      if (balances[tx.fromAccount] !== undefined) balances[tx.fromAccount] -= amt;
    } else if (tx.type === 'transfer') {
      if (balances[tx.fromAccount] !== undefined) balances[tx.fromAccount] -= amt;
      if (balances[tx.toAccount] !== undefined) balances[tx.toAccount] += amt;
    }
  });

  return balances;
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add('hidden'), 2200);
}

function switchView(viewName) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === viewName);
  });

  if (viewName === 'history') renderHistory();
  if (viewName === 'reports') renderReports();
  if (viewName === 'accounts') renderAccountsManage();
  if (viewName === 'dashboard') renderDashboard();
}

function setFormType(type, presetFrom = null, presetTo = null) {
  currentType = type;
  document.querySelectorAll('#typeTabs .tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.type === type);
  });

  const toField = document.getElementById('toAccountField');
  const fromLabel = document.querySelector('#fromAccountField label');
  const catField = document.getElementById('categoryField');

  populateAccountSelects();

  if (type === 'transfer') {
    fromLabel.textContent = 'From Account';
    toField.classList.remove('hidden');
    catField.classList.add('hidden');
  } else {
    fromLabel.textContent = type === 'income' ? 'Deposit To' : 'Pay From';
    toField.classList.add('hidden');
    catField.classList.remove('hidden');
    const catSelect = document.getElementById('txCategory');
    catSelect.innerHTML = CATEGORIES[type]
      .map((c) => `<option value="${c}">${c}</option>`)
      .join('');
  }

  if (presetFrom) document.getElementById('txFromAccount').value = presetFrom;
  if (presetTo) document.getElementById('txToAccount').value = presetTo;
}

function populateAccountSelects() {
  const options = state.accounts
    .map((a) => `<option value="${a.id}">${a.name} (${a.type})</option>`)
    .join('');
  document.getElementById('txFromAccount').innerHTML = options;
  document.getElementById('txToAccount').innerHTML = options;

  const filterAcc = document.getElementById('filterAccount');
  const prev = filterAcc.value;
  filterAcc.innerHTML =
    `<option value="all">All Accounts</option>` + options;
  if (prev) filterAcc.value = prev;
}

function renderTxItem(tx) {
  const from = getAccountById(tx.fromAccount)?.name || 'Unknown';
  const to = getAccountById(tx.toAccount)?.name || 'Unknown';

  let badgeClass = 'income-bg';
  let symbol = '+';
  let title = tx.category || 'Income';
  let sub = `${from} • ${tx.date}`;
  let amountPrefix = '+';

  if (tx.type === 'expense') {
    badgeClass = 'expense-bg';
    symbol = '−';
    title = tx.category || 'Expense';
    amountPrefix = '−';
  } else if (tx.type === 'transfer') {
    badgeClass = 'transfer-bg';
    symbol = '⇄';
    title = `${from} → ${to}`;
    sub = `${tx.note || 'Transfer'} • ${tx.date}`;
    amountPrefix = '';
  } else if (tx.note) {
    sub = `${tx.note} • ${from} • ${tx.date}`;
  }

  return `
    <div class="tx-item">
      <div class="tx-left">
        <div class="tx-badge ${badgeClass}">${symbol}</div>
        <div class="tx-meta">
          <div class="tx-title">${title}</div>
          <div class="tx-sub">${sub}</div>
        </div>
      </div>
      <div class="tx-right">
        <div class="tx-amount ${tx.type}">${amountPrefix}${formatINR(tx.amount)}</div>
        <button class="delete-btn" onclick="deleteTransaction('${tx.id}')">Delete</button>
      </div>
    </div>
  `;
}

function renderDashboard() {
  const balances = calculateBalances();
  const total = Object.values(balances).reduce((a, b) => a + b, 0);

  let income = 0;
  let expense = 0;
  state.transactions.forEach((tx) => {
    if (tx.type === 'income') income += Number(tx.amount);
    if (tx.type === 'expense') expense += Number(tx.amount);
  });

  document.getElementById('totalBalance').textContent = formatINR(total);
  document.getElementById('totalIncome').textContent = formatINR(income);
  document.getElementById('totalExpense').textContent = formatINR(expense);

  const accGrid = document.getElementById('accountsGrid');
  accGrid.innerHTML = state.accounts
    .map(
      (a) => `
      <div class="account-card">
        <div class="acc-type">${a.type}</div>
        <div class="acc-name">${a.name}</div>
        <div class="acc-balance">${formatINR(balances[a.id])}</div>
      </div>
    `
    )
    .join('');

  const recent = [...state.transactions].reverse().slice(0, 5);
  const recentEl = document.getElementById('recentTransactions');
  recentEl.innerHTML = recent.length
    ? recent.map(renderTxItem).join('')
    : `<div class="empty-state">No transactions yet. Tap <strong>+</strong> to add your first entry.</div>`;
}

function renderHistory() {
  const typeFilter = document.getElementById('filterType').value;
  const accFilter = document.getElementById('filterAccount').value;

  const list = [...state.transactions].reverse().filter((tx) => {
    if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
    if (
      accFilter !== 'all' &&
      tx.fromAccount !== accFilter &&
      tx.toAccount !== accFilter
    )
      return false;
    return true;
  });

  const el = document.getElementById('allTransactions');
  el.innerHTML = list.length
    ? list.map(renderTxItem).join('')
    : `<div class="empty-state">No matching transactions found.</div>`;
}

function renderAccountsManage() {
  const balances = calculateBalances();
  const list = document.getElementById('accountsManageList');
  list.innerHTML = state.accounts
    .map(
      (a) => `
      <div class="tx-item">
        <div class="tx-meta">
          <div class="tx-title">${a.name}</div>
          <div class="tx-sub">${a.type.toUpperCase()} • Opening ${formatINR(a.opening)}</div>
        </div>
        <div class="tx-right">
          <div class="tx-amount">${formatINR(balances[a.id])}</div>
        </div>
      </div>
    `
    )
    .join('');
}

window.deleteTransaction = function (id) {
  state.transactions = state.transactions.filter((tx) => tx.id !== id);
  saveState();
  renderDashboard();
  renderHistory();
  showToast('Transaction deleted');
};

function exportCSV() {
  if (!state.transactions.length) {
    showToast('No data to export');
    return;
  }
  const rows = [
    ['Date', 'Type', 'From Account', 'To Account', 'Category', 'Amount', 'Note'],
  ];
  state.transactions.forEach((tx) => {
    rows.push([
      tx.date,
      tx.type,
      getAccountById(tx.fromAccount)?.name || '',
      tx.toAccount ? getAccountById(tx.toAccount)?.name || '' : '',
      tx.category || '',
      tx.amount,
      (tx.note || '').replaceAll('"', '""'),
    ]);
  });
  const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ledgerpro-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV downloaded');
}

// Event Listeners
document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => switchView(btn.dataset.nav));
});

document.getElementById('addAccountBtn').addEventListener('click', () => {
  switchView('accounts');
});

document.querySelectorAll('.action-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    const type = btn.dataset.type;
    switchView('add');
    const cashAcc = state.accounts.find((a) => a.type === 'cash')?.id || state.accounts[0]?.id;
    const bankAcc = state.accounts.find((a) => a.type === 'bank')?.id || state.accounts[0]?.id;

    if (type === 'cash_to_bank') {
      setFormType('transfer', cashAcc, bankAcc);
      document.getElementById('txNote').value = 'Cash deposit to bank';
    } else if (type === 'bank_to_cash') {
      setFormType('transfer', bankAcc, cashAcc);
      document.getElementById('txNote').value = 'Cash withdrawal from bank';
    } else {
      setFormType(type);
      document.getElementById('txNote').value = '';
    }
  });
});

document.querySelectorAll('#typeTabs .tab').forEach((tab) => {
  tab.addEventListener('click', () => setFormType(tab.dataset.type));
});

document.getElementById('txForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseFloat(document.getElementById('txAmount').value);
  const fromAccount = document.getElementById('txFromAccount').value;
  const toAccount = currentType === 'transfer' ? document.getElementById('txToAccount').value : null;
  const category = currentType === 'transfer' ? 'Transfer' : document.getElementById('txCategory').value;
  const date = document.getElementById('txDate').value;
  const note = document.getElementById('txNote').value.trim();

  if (currentType === 'transfer' && fromAccount === toAccount) {
    showToast('Choose two different accounts');
    return;
  }

  state.transactions.push({
    id: 'tx-' + Date.now(),
    type: currentType,
    amount,
    fromAccount,
    toAccount,
    category,
    date,
    note,
  });

  saveState();
  e.target.reset();
  document.getElementById('txDate').valueAsDate = new Date();
  setFormType(currentType);
  showToast('Transaction saved');
  switchView('dashboard');
});

document.getElementById('accountForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = document.getElementById('accName').value.trim();
  const type = document.getElementById('accType').value;
  const opening = parseFloat(document.getElementById('accOpening').value) || 0;

  state.accounts.push({
    id: 'acc-' + Date.now(),
    name,
    type,
    opening,
  });

  saveState();
  populateAccountSelects();
  renderAccountsManage();
  renderDashboard();
  e.target.reset();
  showToast('Account added');
});

document.getElementById('filterType').addEventListener('change', renderHistory);
document.getElementById('filterAccount').addEventListener('change', renderHistory);
document.getElementById('exportBtn').addEventListener('click', exportCSV);

function renderReports() {
  const nowMonth = new Date().toISOString().slice(0, 7);
  let inc = 0;
  let exp = 0;
  const catTotals = {};

  state.transactions.forEach((tx) => {
    if (!tx.date || !tx.date.startsWith(nowMonth)) return;
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') inc += amt;
    if (tx.type === 'expense') {
      exp += amt;
      const cat = tx.category || 'Other Expense';
      catTotals[cat] = (catTotals[cat] || 0) + amt;
    }
  });

  document.getElementById('repIncome').textContent = formatINR(inc);
  document.getElementById('repExpense').textContent = formatINR(exp);
  document.getElementById('repSavings').textContent = formatINR(inc - exp);

  const total = inc + exp || 1;
  document.getElementById('incomeBar').style.width = `${(inc / total) * 100}%`;
  document.getElementById('expenseBar').style.width = `${(exp / total) * 100}%`;

  const breakdown = document.getElementById('categoryBreakdown');
  const entries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  if (!entries.length) {
    breakdown.innerHTML = `<div class="empty-state">No expenses recorded this month yet.</div>`;
    return;
  }

  breakdown.innerHTML = entries
    .map(([cat, amt]) => {
      const pct = Math.round((amt / (exp || 1)) * 100);
      return `
        <div class="breakdown-row">
          <div class="breakdown-top">
            <span>${cat}</span>
            <strong>${formatINR(amt)} (${pct}%)</strong>
          </div>
          <div class="breakdown-bar">
            <div class="breakdown-fill" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

function backupJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ledgerpro-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup saved');
}

function restoreJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data.accounts || !data.transactions) throw new Error('Invalid');
      state = data;
      saveState();
      populateAccountSelects();
      renderDashboard();
      renderAccountsManage();
      renderReports();
      showToast('Data restored');
    } catch {
      showToast('Invalid backup file');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

document.getElementById('backupBtn').addEventListener('click', backupJSON);
document.getElementById('restoreInput').addEventListener('change', restoreJSON);

// Init
document.getElementById('txDate').valueAsDate = new Date();
populateAccountSelects();
setFormType('income');
renderDashboard();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
