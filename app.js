// ═══════════════════════════════════════════════════
//  SPENDSENSE — app.js (Enhanced AI & Alerts)
// ═══════════════════════════════════════════════════

let expenses = [];
let budgets = JSON.parse(localStorage.getItem('ss3_bud')) || {};
let salary = parseFloat(localStorage.getItem('ss3_sal')) || 0;
let lastMilestone = parseInt(localStorage.getItem('ss3_mile')) || 0;
let currentFilter = "month";
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
let currentMonthIndex = new Date().getMonth();
function getAvailableMonths() {
  const set = new Set();
  expenses.forEach(e => {
    set.add(new Date(e.date).getMonth());
  });
  return Array.from(set);
}

function setFilter(type) {
  currentFilter = type;

  document.querySelectorAll(".filter-type button")
    .forEach(b => b.classList.remove("active"));

  event.target.classList.add("active");

  renderCharts();
}

function changeMonth(step) {
  const available = getAvailableMonths();
  if (!available.length) return;

  let idx = available.indexOf(currentMonthIndex);
  if (idx === -1) idx = 0;

  idx += step;

  if (idx < 0) idx = available.length - 1;
  if (idx >= available.length) idx = 0;

  currentMonthIndex = available[idx];

  document.getElementById("currentMonth").textContent =
    months[currentMonthIndex];

  renderCharts();
}

async function loadExpenses() {
  const res = await fetch("/api/expenses", {
    credentials: "include"
  });

  if (res.status === 401) {
    // 🔥 redirect to login
    window.location.href = "/auth";
    return;
  }

  expenses = await res.json();
  renderAll();
}

// ── CATEGORY CONFIG ───────────────────────────────
const CATS = {
  Food: { emoji: '🍔', color: '#ef4444' },
  Transport: { emoji: '🚗', color: '#3b82f6' },
  Shopping: { emoji: '🛍️', color: '#ec4899' },
  Bills: { emoji: '💡', color: '#f59e0b' },
  Entertainment: { emoji: '🎬', color: '#8b5cf6' },
  Health: { emoji: '💊', color: '#10b981' },
  Education: { emoji: '📚', color: '#6366f1' },
  Other: { emoji: '📦', color: '#64748b' },
};

const KW = {
  Food: ['swiggy', 'zomato', 'food', 'restaurant', 'pizza', 'burger', 'biryani', 'cafe', 'coffee', 'tea', 'snack', 'lunch', 'dinner', 'breakfast', 'eat', 'hotel', 'dominos', 'kfc', 'mcdonalds', 'subway', 'mess', 'paratha', 'dosa', 'idli', 'thali', 'canteen'],
  Transport: ['uber', 'ola', 'rapido', 'bus', 'train', 'metro', 'auto', 'petrol', 'diesel', 'fuel', 'cab', 'taxi', 'flight', 'ticket', 'toll', 'parking', 'bike'],
  Shopping: ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'mall', 'shop', 'clothes', 'dress', 'shoes', 'bag', 'fashion', 'online', 'order', 'purchase'],
  Bills: ['electricity', 'current', 'bill', 'water', 'gas', 'internet', 'wifi', 'broadband', 'recharge', 'mobile', 'phone', 'rent', 'emi', 'insurance', 'subscription'],
  Entertainment: ['netflix', 'prime', 'hotstar', 'spotify', 'youtube', 'movie', 'theatre', 'game', 'concert', 'event', 'show', 'disney', 'gaming'],
  Health: ['hospital', 'doctor', 'medicine', 'pharmacy', 'medical', 'clinic', 'lab', 'test', 'apollo', 'health', 'chemist', 'tablet', 'gym', 'injection', 'dentist'],
  Education: ['college', 'school', 'course', 'book', 'stationery', 'fees', 'tuition', 'udemy', 'coursera', 'exam', 'notes', 'coaching'],
};

// ── AUTO DETECT CATEGORY ──────────────────────────
function detectCat(name) {
  const l = name.toLowerCase();
  for (const [cat, words] of Object.entries(KW)) {
    if (words.some(w => l.includes(w))) return cat;
  }
  return 'Other';
}

// ── NAME INPUT HANDLER ────────────────────────────
function onNameInput(val) {
  const cat = detectCat(val);
  const select = document.getElementById('eCat');
  if (val.length > 2) {
    select.value = cat;
  }
}

// ── TAB SWITCHING ─────────────────────────────────
function switchTab(btn, view) {
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.view-panel').forEach(v => v.style.display = 'none');
  const targetView = document.getElementById('view-' + view);
  if (targetView) {
    targetView.style.display = 'block';
  }

  if (view === 'analytics') renderAnalytics();
  if (view === 'budgets') renderBudgetProgress();
}

// ── ADD EXPENSE ────────────────────────────────────
async function addExpense() {
  const name = document.getElementById('eName').value.trim();
  const amount = parseFloat(document.getElementById('eAmt').value);
  const date = document.getElementById('eDate').value;
  const cat = document.getElementById('eCat').value;

  if (!name) return showToast('⚠️ Enter a description');
  if (!amount || amount <= 0) return showToast('⚠️ Enter a valid amount');
  if (!date) return showToast('⚠️ Select a date');

  await fetch("/api/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name, amount, date, category: cat })
  });

  loadExpenses();
  renderAll();

  // Reset form
  document.getElementById('eName').value = '';
  document.getElementById('eAmt').value = '';
  document.getElementById('eDate').valueAsDate = new Date();
  document.getElementById('eCat').value = 'Food';

  showToast(`✅ Added "${name}" — ${fmt(amount)}`);
}

// ── DELETE ────────────────────────────────────────
async function deleteExpense(id) {
  await fetch(`/api/expenses/${id}`, { method: "DELETE" });
  loadExpenses();
  save();
  renderAll();
  showToast('🗑 Removed');
}


// ── CLEAR ALL ─────────────────────────────────────
async function clearAll() {
  if (!confirm('Delete ALL expenses? This cannot be undone.')) return;

  try {
    await fetch("/api/expenses/clear", {
      method: "DELETE",
      credentials: "include"
    });

    expenses = [];
    renderAll();

    showToast('🗑 All cleared');

  } catch (err) {
    console.error(err);
    showToast('❌ Failed to clear data');
  }
}

// ── SALARY ────────────────────────────────────────
function setSalary() {
  const v = parseFloat(document.getElementById('salIn').value);
  if (!v || v <= 0) return showToast('⚠️ Enter a valid salary');
  salary = v;
  lastMilestone = 0;
  localStorage.removeItem('ss3_mile');
  save();
  renderAll();
  showToast(`💼 Salary set to ${fmt(v)}`);
}

// ── BUDGET ────────────────────────────────────────
function setBudget(cat, val) {
  const v = parseFloat(val) || 0;
  if (v > 0) budgets[cat] = v; else delete budgets[cat];
  save();
  renderBudgetProgress();
}

// ── SAVE ──────────────────────────────────────────
function save() {
  localStorage.setItem('ss3_exp', JSON.stringify(expenses));
  localStorage.setItem('ss3_bud', JSON.stringify(budgets));
  localStorage.setItem('ss3_sal', salary);
}

// ── HELPERS ───────────────────────────────────────
function fmt(n) { return '₹' + Number(n).toLocaleString('en-IN'); }
function fmtD(d) { return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); }

function catTotals(expList) {
  const t = {};
  (expList || expenses).forEach(e => {
    t[e.category] = (t[e.category] || 0) + e.amount;
  });
  return t;
}

function monthKey(dateStr) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function nowMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function prevMonthKey() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthlyBreakdown() {
  const r = {};
  expenses.forEach(e => {
    const mk = monthKey(e.date);
    if (!r[mk]) r[mk] = {};
    r[mk][e.category] = (r[mk][e.category] || 0) + e.amount;
  });
  return r;
}

// ── RENDER ALL ────────────────────────────────────
function renderAll() {
  renderSummary();
  renderTxList();
  renderSalaryUI();
  renderTrendAnalysis();
  renderBudgetProgress();
  if (typeof renderCharts === 'function') renderCharts();
}

// ── SUMMARY KPIs ──────────────────────────────────
function renderSummary() {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const now = new Date();
  const monthExp = expenses.filter(e => {
    const d = new Date(e.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const monthTotal = monthExp.reduce((s, e) => s + e.amount, 0);
  const ct = catTotals();
  const top = Object.entries(ct).sort((a, b) => b[1] - a[1])[0];

  const rem = salary > 0 ? salary - monthTotal : 0;

  document.getElementById('stTotal').textContent = fmt(total);
  document.getElementById('stMonth').textContent = fmt(monthTotal);
  document.getElementById('stTop').textContent = top ? `${CATS[top[0]]?.emoji} ${top[0]}` : '—';
  document.getElementById('hSaved').textContent = fmt(rem);

  // Update greeting based on time
  const name = localStorage.getItem("username") || "";

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good Morning" :
      hour < 18 ? "Good Afternoon" :
        "Good Evening";

  document.getElementById("greeting").textContent =
    `${greeting}, ${name}`;
}

// ── TRANSACTION LIST ──────────────────────────────
function renderTxList() {
  const el = document.getElementById('txList');
  if (!expenses.length) {
    el.innerHTML = '<div class="empty-state" style="text-align:center; padding: 2rem; color: var(--text-muted);"><p>No transactions yet</p></div>';
    return;
  }
  el.innerHTML = expenses.slice(0, 30).map(e => {
    const c = CATS[e.category] || CATS.Other;
    return `<div class="tx-item">
      <div class="tx-info">
          <div class="tx-name">${c.emoji} ${e.name}</div>
          <div class="tx-meta">${e.category} · ${fmtD(e.date)}</div>
      </div>
      <div style="display:flex; align-items:center; gap:1rem;">
        <span class="tx-amt">${fmt(e.amount)}</span>
        <button onclick="deleteExpense(${e.id})" style="background:none; border:none; color:var(--danger); cursor:pointer; font-size:1.2rem;">✕</button>
      </div>
    </div>`;
  }).join('');
}

// ── SALARY UI ────────────────────────────────────
function renderSalaryUI() {
  if (!salary) {
    document.getElementById('hPct').textContent = '0%';
    document.getElementById('spsFill').style.width = '0%';
    return;
  }

  document.getElementById('salIn').value = salary;

  const now = new Date();
  const monthTotal = expenses.filter(e => {
    const d = new Date(e.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((s, e) => s + e.amount, 0);

  const pct = Math.min(((monthTotal / salary) * 100), 100).toFixed(1);

  document.getElementById('hPct').textContent = `${pct}%`;
  const fill = document.getElementById('spsFill');
  fill.style.width = `${pct}%`;

  // Color logic for progress bar
  if (pct >= 100) fill.style.backgroundColor = 'var(--danger)';
  else if (pct >= 80) fill.style.backgroundColor = 'var(--warning)';
  else fill.style.backgroundColor = 'var(--primary)';

  checkMilestones(parseFloat(pct));
}

// ── SALARY MILESTONE ALERTS ───────────────────────
function checkMilestones(pct) {
  const levels = [
    { t: 100, icon: '🚨', title: 'Budget Exceeded!', msg: `You've spent 100% of your salary. Time to stop! Please spend wisely and review your expenses.`, bar: 'red-bar' },
    { t: 90, icon: '⚠️', title: '90% Salary Spent', msg: `Only 10% of your salary remains. Warning: You are very close to your limit. Spend wisely!`, bar: 'red-bar' },
    { t: 70, icon: '⚡', title: '70% Salary Spent', msg: `You've crossed 70% of your monthly salary. It's time to be cautious with your spending.`, bar: 'amber-bar' },
    { t: 50, icon: '💡', title: 'Halfway Point', msg: `You've spent 50% of your monthly salary. Keep an eye on your remaining balance.`, bar: 'amber-bar' },
  ];
  for (const lvl of levels) {
    if (pct >= lvl.t && lastMilestone < lvl.t) {
      lastMilestone = lvl.t;
      localStorage.setItem('ss3_mile', lastMilestone);
      showMilestone(lvl);
      break;
    }
  }
}

function showMilestone(m) {
  const el = document.getElementById('milestoneToast');
  document.getElementById('mpIcon').textContent = m.icon;
  document.getElementById('mpTitle').textContent = m.title;
  document.getElementById('mpMsg').textContent = m.msg;
  el.style.display = 'block';
  // Add a class for styling based on severity
  el.className = 'milestone-popup ' + (m.t >= 90 ? 'danger-alert' : 'warning-alert');
  setTimeout(() => { el.style.display = 'none'; }, 10000);
}

// ── TREND ANALYSIS ────────────────────────────────
function renderTrendAnalysis() {
  const container = document.getElementById('trendGrid');
  const bd = monthlyBreakdown();
  const currKey = nowMonthKey();
  const prevKey = prevMonthKey();
  const curr = bd[currKey] || {};
  const prev = bd[prevKey] || {};
  const cats = Object.keys(CATS);
  const active = cats.filter(c => (curr[c] || 0) > 0 || (prev[c] || 0) > 0);

  if (!active.length) {
    container.innerHTML = '<p style="grid-column: 1/-1; text-align:center; padding: 1rem; color:var(--text-muted);">Add expenses to see AI spending analysis.</p>';
    return;
  }

  container.innerHTML = active.map(cat => {
    const c = CATS[cat];
    const cAmt = curr[cat] || 0;
    const pAmt = prev[cat] || 0;

    let cls = 'neutral', arrow = '→', diffTxt = 'New category', diffCls = '';

    if (pAmt > 0 && cAmt > 0) {
      const diff = cAmt - pAmt;
      const diffPct = ((Math.abs(diff) / pAmt) * 100).toFixed(0);
      if (cAmt > pAmt) {
        cls = 'overspend'; arrow = '↑';
        diffTxt = `+${fmt(diff)} (+${diffPct}%) vs last month`;
        diffCls = 'alert';
      } else if (cAmt < pAmt) {
        cls = 'good'; arrow = '↓';
        diffTxt = `-${fmt(Math.abs(diff))} (–${diffPct}%) vs last month`;
        diffCls = 'safe';
      } else {
        diffTxt = 'Same as last month';
      }
    } else if (pAmt > 0 && cAmt === 0) {
      cls = 'good'; arrow = '↓'; diffTxt = 'No spend this month'; diffCls = 'safe';
    }

    return `<div class="trend-chip ${cls}">
      <div class="tc-top">
        <span>${c.emoji} ${cat}</span>
        <span class="tc-arr">${arrow}</span>
      </div>
      <div class="tc-amt">${cAmt > 0 ? fmt(cAmt) : '—'}</div>
      <div class="tc-diff ${diffCls}">${diffTxt}</div>
      ${cAmt > pAmt && pAmt > 0 ? `<div style="font-size:0.7rem; color:var(--danger); font-weight:700; margin-top:0.25rem;">⚠️ High Spending Alert</div>` : ''}
    </div>`;
  }).join('');
}

// ── BUDGET PROGRESS ───────────────────────────────
function renderBudgetProgress() {
  const el = document.getElementById('budgProg');
  const ct = catTotals();
  const entries = Object.entries(budgets).filter(([, v]) => v > 0);

  if (!entries.length) {
    el.innerHTML = '<p style="text-align:center; padding: 2rem; color:var(--text-muted);">Set budget limits to track progress.</p>';
    return;
  }

  el.innerHTML = entries.map(([cat, budget]) => {
    const spent = ct[cat] || 0;
    const raw = (spent / budget) * 100;
    const disp = Math.min(raw, 100).toFixed(0);
    const cls = raw >= 100 ? 'danger' : raw >= 80 ? 'warn' : '';
    const status = raw >= 100
      ? `🔴 Exceeded by ${fmt(spent - budget)}`
      : raw >= 80
        ? `⚠️ ${fmt(budget - spent)} left`
        : `✅ ${fmt(budget - spent)} left`;
    const emoji = CATS[cat]?.emoji || '📦';

    return `<div class="bp-item">
      <div class="bp-meta">
        <span>${emoji} ${cat}</span>
        <span>${fmt(spent)} / ${fmt(budget)}</span>
      </div>
      <div class="bp-track">
        <div class="bp-fill ${cls}" style="width:${disp}%"></div>
      </div>
      <div style="font-size:0.8rem; font-weight:600; margin-top:0.25rem;">${status}</div>
    </div>`;
  }).join('');
}

// ── ANALYTICS PANEL ───────────────────────────────
function renderAnalytics() {
  const el = document.getElementById('insightsList');
  if (expenses.length < 2) { el.innerHTML = '<p style="text-align:center; padding: 2rem; color:var(--text-muted);">Add more expenses to generate insights.</p>'; return; }

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const ct = catTotals();
  const sorted = Object.entries(ct).sort((a, b) => b[1] - a[1]);
  const ins = [];

  if (sorted[0]) {
    const [cat, amt] = sorted[0];
    ins.push({ i: '🏆', t: `<strong>${cat}</strong> is your highest spend — ${fmt(amt)} (${((amt / total) * 100).toFixed(0)}% of total)` });
  }

  const bd = monthlyBreakdown();
  const ck = nowMonthKey();
  const pk = prevMonthKey();
  if (bd[ck] && bd[pk]) {
    const cT = Object.values(bd[ck]).reduce((a, b) => a + b, 0);
    const pT = Object.values(bd[pk]).reduce((a, b) => a + b, 0);
    if (pT > 0) {
      const chg = ((cT - pT) / pT * 100).toFixed(0);
      const dir = cT > pT ? '↑' : '↓';
      ins.push({ i: '📅', t: `This month you're spending <strong>${dir} ${Math.abs(chg)}%</strong> ${cT > pT ? 'more' : 'less'} compared to last month` });
    }
  }

  const avg = (total / expenses.length).toFixed(0);
  ins.push({ i: '📊', t: `Average spend per transaction: <strong>${fmt(avg)}</strong>` });

  el.innerHTML = ins.map(i => `
    <div style="display:flex; gap:1rem; padding:1rem; background:var(--bg-app); border-radius:var(--radius-md); margin-bottom:0.75rem;">
        <span style="font-size:1.5rem;">${i.i}</span>
        <span style="font-size:0.95rem; color:var(--text-main);">${i.t}</span>
    </div>
  `).join('');
  if (salary > 0) {
  const total = expenses.reduce((s,e)=>s+e.amount,0);

  if (total > salary) {
    ins.push({i:"🚨", t:"You are overspending. Reduce unnecessary expenses."});
  } else if (total > salary*0.7) {
    ins.push({i:"⚠️", t:"You have used 70% of salary. Be careful."});
  } else {
    ins.push({i:"💡", t:"Great! You are managing money well."});
  }
}
}

// ── TOAST ─────────────────────────────────────────
let toastT;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.display = 'block';
  t.style.position = 'fixed';
  t.style.bottom = '2rem';
  t.style.right = '2rem';
  t.style.background = 'var(--text-main)';
  t.style.color = 'white';
  t.style.padding = '0.75rem 1.5rem';
  t.style.borderRadius = 'var(--radius-md)';
  t.style.zIndex = '9999';
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.style.display = 'none'; }, 2500);
}

// ── INIT ──────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('eDate').valueAsDate = new Date();
  Object.entries(budgets).forEach(([cat, val]) => {
    const el = document.getElementById('b_' + cat);
    if (el) el.value = val;
  });
  if (salary) document.getElementById('salIn').value = salary;
  renderAll();
});


const login = document.getElementsByClassName("login")[0];
login.addEventListener("click", () => {

  window.location.href = "auth.html"
})
window.onload = () => {
  loadExpenses();
};
