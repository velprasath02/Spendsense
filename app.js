// ═══════════════════════════════════════════════════
//  SPENDSENSE — app.js (API Integration & Settings Sync)
// ═══════════════════════════════════════════════════

let expenses = [];
let budgets = {};
let salary = 0;
let lastMilestone = parseInt(localStorage.getItem('ss3_mile')) || 0;
let currentFilter = "month";
let userProfile = null;

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
let currentMonthIndex = new Date().getMonth();

function getAvailableMonths() {
  const set = new Set();
  expenses.forEach(e => {
    set.add(new Date(e.date).getMonth());
  });
  return Array.from(set).sort((a, b) => a - b);
}

function setFilter(type) {
  currentFilter = type;

  document.querySelectorAll(".filter-type button")
    .forEach(b => b.classList.remove("active"));

  const btnMap = {
    day: "btnFilterDay",
    week: "btnFilterWeek",
    month: "btnFilterMonth"
  };
  
  const activeBtn = document.getElementById(btnMap[type]);
  if (activeBtn) activeBtn.classList.add("active");

  const monthNav = document.getElementById("monthNav");
  if (monthNav) {
    monthNav.style.display = type === "month" ? "flex" : "none";
  }

  renderCharts();
}

function changeMonth(step) {
  const available = getAvailableMonths();
  if (!available.length) return;

  let idx = available.indexOf(currentMonthIndex);
  if (idx === -1) {
    // If current month is not available, default to the latest available month
    currentMonthIndex = available[available.length - 1];
    idx = available.length - 1;
  }

  idx += step;

  if (idx < 0) idx = available.length - 1;
  if (idx >= available.length) idx = 0;

  currentMonthIndex = available[idx];

  document.getElementById("currentMonth").textContent = months[currentMonthIndex];
  renderCharts();
}

// ── USER PROFILE & DATA INITIALIZATION ────────────────
async function loadUserProfileAndSettings() {
  try {
    const res = await fetch("/api/auth/me", { credentials: "include" });
    if (res.status === 401) {
      window.location.href = "/auth";
      return;
    }
    
    if (!res.ok) {
      throw new Error("Failed to load user profile");
    }

    userProfile = await res.json();
    
    // Bind profile metadata to DOM
    const fullName = `${userProfile.first_name} ${userProfile.last_name || ""}`.trim();
    document.getElementById("profileName").textContent = fullName;
    document.getElementById("profileEmail").textContent = userProfile.email;
    
    // Dynamic avatar from initials
    const initials = (userProfile.first_name[0] + (userProfile.last_name ? userProfile.last_name[0] : "")).toUpperCase();
    document.getElementById("userAvatar").textContent = initials;
    
    // Set local state salary
    salary = parseFloat(userProfile.salary) || 0;
    document.getElementById('salIn').value = salary > 0 ? salary : "";

    // Sync database configurations
    await loadBudgets();
    await loadExpenses();

  } catch (err) {
    console.error("Initialization Error:", err);
    showToast("❌ Session error. Redirecting...");
    setTimeout(() => { window.location.href = "/auth"; }, 1500);
  }
}

async function loadBudgets() {
  try {
    const res = await fetch("/api/budgets", { credentials: "include" });
    if (res.ok) {
      budgets = await res.json();
      // Bind budgets to budgeting inputs
      Object.entries(budgets).forEach(([cat, val]) => {
        const el = document.getElementById('b_' + cat);
        if (el) el.value = val;
      });
    }
  } catch (err) {
    console.error("Load Budgets Error:", err);
  }
}

async function loadExpenses() {
  try {
    const res = await fetch("/api/expenses", { credentials: "include" });
    if (res.status === 401) {
      window.location.href = "/auth";
      return;
    }
    expenses = await res.json();
    
    // Initialize Month switcher with current month name
    document.getElementById("currentMonth").textContent = months[currentMonthIndex];
    
    renderAll();
  } catch (err) {
    console.error("Load Expenses Error:", err);
    showToast("❌ Failed to load expense database");
  }
}

// ── CATEGORY CONFIG ───────────────────────────────
const CATS = {
  Food: { emoji: '🍔', color: '#10b981' },
  Transport: { emoji: '🚗', color: '#3b82f6' },
  Shopping: { emoji: '🛍️', color: '#f43f5e' },
  Bills: { emoji: '💡', color: '#f59e0b' },
  Entertainment: { emoji: '🎬', color: '#8b5cf6' },
  Health: { emoji: '💊', color: '#06b6d4' },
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

  try {
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ name, amount, date, category: cat })
    });

    if (res.ok) {
      showToast(`✅ Added "${name}" — ${fmt(amount)}`);
      // Reset form
      document.getElementById('eName').value = '';
      document.getElementById('eAmt').value = '';
      document.getElementById('eDate').valueAsDate = new Date();
      document.getElementById('eCat').value = 'Food';
      
      await loadExpenses();
    } else {
      showToast('❌ Failed to add expense');
    }
  } catch (err) {
    showToast('❌ Network error adding expense');
  }
}

async function handleAddExpense() {
  await addExpense();
  toggleAddModal();
}

// ── DELETE EXPENSE ──────────────────────────────────
async function deleteExpense(id) {
  try {
    const res = await fetch(`/api/expenses/${id}`, { 
      method: "DELETE",
      credentials: "include"
    });
    if (res.ok) {
      showToast('🗑 Transaction removed');
      await loadExpenses();
    } else {
      showToast('❌ Failed to delete transaction');
    }
  } catch (err) {
    showToast('❌ Network error deleting transaction');
  }
}

// ── CLEAR ALL EXPENSES ──────────────────────────────
async function clearAll() {
  if (!confirm('Delete ALL expenses? This cannot be undone.')) return;

  try {
    const res = await fetch("/api/expenses/clear", {
      method: "DELETE",
      credentials: "include"
    });

    if (res.ok) {
      expenses = [];
      renderAll();
      showToast('🗑 All cleared');
    } else {
      showToast('❌ Failed to clear database');
    }
  } catch (err) {
    console.error(err);
    showToast('❌ Failed to clear data');
  }
}

// ── SALARY CONTROL ──────────────────────────────────
async function setSalary() {
  const v = parseFloat(document.getElementById('salIn').value);
  if (isNaN(v) || v <= 0) return showToast('⚠️ Enter a valid salary');
  
  try {
    const res = await fetch("/api/user/salary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ salary: v })
    });
    
    if (res.ok) {
      salary = v;
      lastMilestone = 0;
      localStorage.removeItem('ss3_mile');
      renderAll();
      showToast(`💼 Salary set to ${fmt(v)}`);
    } else {
      const data = await res.json();
      showToast(`❌ ${data.error || "Failed to update salary"}`);
    }
  } catch (err) {
    showToast('❌ Network error. Try again.');
  }
}

// ── BUDGET CONTROL ──────────────────────────────────
async function setBudget(cat, val) {
  const v = parseFloat(val) || 0;
  
  try {
    const res = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ category: cat, amount: v })
    });
    
    if (res.ok) {
      if (v > 0) {
        budgets[cat] = v;
      } else {
        delete budgets[cat];
      }
      renderBudgetProgress();
      showToast(`🎯 Budget saved for ${cat}`);
    } else {
      showToast("❌ Failed to save budget limit");
    }
  } catch (err) {
    showToast("❌ Network error saving budget");
  }
}

// ── LOGOUT SESSION ──────────────────────────────────
async function logout() {
  try {
    const res = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include"
    });
    if (res.ok) {
      window.location.href = "/auth";
    }
  } catch (err) {
    showToast("❌ Logout failed");
  }
}

// ── FORMATTERS & CALCULATORS ──────────────────────────
function fmt(n) { return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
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

// ── CORE RENDERING PIPELINE ───────────────────────────
function renderAll() {
  renderSummary();
  renderTxList();
  renderSalaryUI();
  renderTrendAnalysis();
  renderBudgetProgress();
  if (typeof renderCharts === 'function') renderCharts();
}

// ── SUMMARY STATS ────────────────────────────────────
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
  document.getElementById('stTop').textContent = top ? `${CATS[top[0]]?.emoji || '📦'} ${top[0]}` : '—';
  document.getElementById('hSaved').textContent = fmt(rem);

  // Time-sensitive Greetings
  const name = userProfile ? userProfile.first_name : "User";
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good Morning" :
      hour < 18 ? "Good Afternoon" :
        "Good Evening";

  document.getElementById("greeting").textContent = `${greeting}, ${name}`;
}

// ── TRANSACTION LISTS ───────────────────────────────
function renderTxList() {
  const el = document.getElementById('txList');
  if (!expenses.length) {
    el.innerHTML = '<div class="empty-state"><p>No transactions yet</p></div>';
    return;
  }
  
  el.innerHTML = expenses.slice(0, 30).map(e => {
    const c = CATS[e.category] || CATS.Other;
    return `<div class="tx-item">
      <div class="tx-info">
          <div class="tx-name">${c.emoji} ${e.name}</div>
          <div class="tx-meta">${e.category} · ${fmtD(e.date)}</div>
      </div>
      <div style="display:flex; align-items:center; gap:0.75rem;">
        <span class="tx-amt">${fmt(e.amount)}</span>
        <button class="btn-tx-del" onclick="deleteExpense(${e.id})">✕</button>
      </div>
    </div>`;
  }).join('');
}

// ── SALARY & ALERTS PIPELINE ─────────────────────────
function renderSalaryUI() {
  if (!salary) {
    document.getElementById('hPct').textContent = '0%';
    document.getElementById('spsFill').style.width = '0%';
    return;
  }

  const now = new Date();
  const monthTotal = expenses.filter(e => {
    const d = new Date(e.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((s, e) => s + e.amount, 0);

  const pct = Math.min(((monthTotal / salary) * 100), 100).toFixed(1);

  document.getElementById('hPct').textContent = `${pct}%`;
  const fill = document.getElementById('spsFill');
  fill.style.width = `${pct}%`;

  if (pct >= 100) fill.style.background = 'var(--danger)';
  else if (pct >= 80) fill.style.background = 'var(--warning)';
  else fill.style.background = 'linear-gradient(90deg, var(--primary) 0%, var(--secondary) 100%)';

  checkMilestones(parseFloat(pct));
}

function checkMilestones(pct) {
  const levels = [
    { t: 100, icon: '🚨', title: 'Salary Exceeded!', msg: `You've spent 100% of your monthly salary limit. Please stop unnecessary expenses!`, bar: 'red-bar' },
    { t: 90, icon: '⚠️', title: '90% Salary Spent', msg: `Caution: Only 10% of your monthly income remains. Plan your next transactions wisely.`, bar: 'red-bar' },
    { t: 70, icon: '⚡', title: '70% Salary Spent', msg: `You have utilized 70% of your monthly salary. Time to review your budget list.`, bar: 'amber-bar' },
    { t: 50, icon: '💡', title: 'Halfway Spent', msg: `You have crossed 50% of your monthly income. Keep up the check!`, bar: 'amber-bar' },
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
  el.className = 'milestone-popup ' + (m.t >= 90 ? 'danger-alert' : 'warning-alert');
  setTimeout(() => { el.style.display = 'none'; }, 9000);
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
    container.innerHTML = '<div class="empty-state" style="grid-column: 1/-1;"><p>Add expenses to see spending analytics</p></div>';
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
      ${cAmt > pAmt && pAmt > 0 ? `<div style="font-size:0.7rem; color:#fda4af; font-weight:700; margin-top:0.35rem;">⚠️ Spending Spike</div>` : ''}
    </div>`;
  }).join('');
}

// ── BUDGETS PROGRESS GRID ────────────────────────────
function renderBudgetProgress() {
  const el = document.getElementById('budgProg');
  const ct = catTotals();
  const entries = Object.entries(budgets).filter(([, v]) => v > 0);

  if (!entries.length) {
    el.innerHTML = '<div class="empty-state"><p>Set category budgets in the form to track threshold status.</p></div>';
    return;
  }

  el.innerHTML = entries.map(([cat, budget]) => {
    const spent = ct[cat] || 0;
    const raw = (spent / budget) * 100;
    const disp = Math.min(raw, 100).toFixed(0);
    const cls = raw >= 100 ? 'danger' : raw >= 80 ? 'warn' : '';
    
    let status = '';
    if (raw >= 100) {
      status = `<span style="color:#fda4af;">🔴 Limit crossed by ${fmt(spent - budget)}</span>`;
    } else if (raw >= 80) {
      status = `<span style="color:#fde047;">⚠️ Alert: ${fmt(budget - spent)} left</span>`;
    } else {
      status = `<span style="color:#6ee7b7;">✅ Safe: ${fmt(budget - spent)} left</span>`;
    }
    const emoji = CATS[cat]?.emoji || '📦';

    return `<div class="bp-item">
      <div class="bp-meta">
        <span>${emoji} ${cat}</span>
        <span>${fmt(spent)} / ${fmt(budget)}</span>
      </div>
      <div class="bp-track">
        <div class="bp-fill ${cls}" style="width:${disp}%"></div>
      </div>
      <div class="bp-status">${status}</div>
    </div>`;
  }).join('');
}

// ── INSIGHTS & ANALYTICS VIEWS ─────────────────────────
function renderAnalytics() {
  const el = document.getElementById('insightsList');
  if (expenses.length < 2) { 
    el.innerHTML = '<div class="empty-state"><p>Add more expenses to generate AI financial insights.</p></div>'; 
    return; 
  }

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const ct = catTotals();
  const sorted = Object.entries(ct).sort((a, b) => b[1] - a[1]);
  const ins = [];

  if (sorted[0]) {
    const [cat, amt] = sorted[0];
    ins.push({ 
      i: '🏆', 
      t: `Your primary expense category is <strong>${cat}</strong>, accounting for <strong>${fmt(amt)}</strong> (${((amt / total) * 100).toFixed(0)}% of your total spending).` 
    });
  }

  const bd = monthlyBreakdown();
  const ck = nowMonthKey();
  const pk = prevMonthKey();
  if (bd[ck] && bd[pk]) {
    const cT = Object.values(bd[ck]).reduce((a, b) => a + b, 0);
    const pT = Object.values(bd[pk]).reduce((a, b) => a + b, 0);
    if (pT > 0) {
      const chg = ((cT - pT) / pT * 100).toFixed(0);
      const dir = cT > pT ? 'increased by' : 'decreased by';
      const color = cT > pT ? '#fda4af' : '#6ee7b7';
      ins.push({ 
        i: cT > pT ? '📈' : '📉', 
        t: `Your total spending this month has <strong style="color:${color};">${dir} ${Math.abs(chg)}%</strong> compared to the previous calendar month.` 
      });
    }
  }

  const avg = (total / expenses.length).toFixed(0);
  ins.push({ 
    i: '📊', 
    t: `Your average transaction size across all registered records stands at <strong>${fmt(avg)}</strong>.` 
  });

  if (salary > 0) {
    const monthExpNow = expenses.filter(e => {
      const d = new Date(e.date);
      const today = new Date();
      return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
    }).reduce((s,e) => s + e.amount, 0);

    if (monthExpNow > salary) {
      ins.push({ i: '🚨', t: '<strong>Overspending Warning</strong>: Your current month\'s expenses exceed your registered income. We advise deferring non-essential purchases.' });
    } else if (monthExpNow > salary * 0.75) {
      ins.push({ i: '⚠️', t: '<strong>Budget Alert</strong>: You have consumed over 75% of your registered income. Consider monitoring your active shopping and bills.' });
    } else {
      ins.push({ i: '✨', t: '<strong>Healthy Status</strong>: Your spending velocity is well below your monthly income. Great job managing your wallet!' });
    }
  }

  el.innerHTML = ins.map(i => `
    <div class="insight-card">
        <div class="insight-icon">${i.i}</div>
        <div class="insight-text">${i.t}</div>
    </div>
  `).join('');
}

// ── TOAST ALERTS ─────────────────────────────────────
let toastT;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.style.display = 'none'; }, 2800);
}

// ── MOUNT HANDLERS ───────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  loadUserProfileAndSettings();
});


// ── MOBILE LAYOUT TOGGLES ────────────────────────────
function toggleSidebar() {
  const sidebar = document.getElementById("appSidebar");
  const overlay = document.getElementById("sidebarOverlay");
  if (sidebar) sidebar.classList.toggle("active");
  if (overlay) overlay.classList.toggle("active");
}

function handleNavClick(btn, view) {
  switchTab(btn, view);
  
  // Close the drawer overlay automatically on mobile
  const sidebar = document.getElementById("appSidebar");
  const overlay = document.getElementById("sidebarOverlay");
  if (sidebar) sidebar.classList.remove("active");
  if (overlay) overlay.classList.remove("active");
}
