let pieInst = null, monthInst = null;

Chart.defaults.color = '#64748b';
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.font.size = 12;

const CC = {
  Food: '#10b981',
  Transport: '#3b82f6',
  Shopping: '#ef4444',
  Bills: '#f59e0b',
  Entertainment: '#8b5cf6',
  Health: '#06b6d4',
  Education: '#f43f5e',
  Other: '#94a3b8',
};

function renderCharts() {
  const now = new Date();

  const filtered = expenses.filter(e => {
    const d = new Date(e.date);

    if (currentFilter === "day") {
      return d.toDateString() === now.toDateString();
    }

    if (currentFilter === "week") {
      const diff = (now - d) / (1000 * 60 * 60 * 24);
      return diff <= 7;
    }

    return d.getMonth() === currentMonthIndex;
  });

  const ct = {};
  filtered.forEach(e => {
    ct[e.category] = (ct[e.category] || 0) + e.amount;
  });

  const labels = Object.keys(ct);
  const data = Object.values(ct);

  if (labels.length === 0) {
    labels.push("No Data");
    data.push(1);
  }

  const colors = labels.map(l => CC[l] || '#cbd5e1');

  // PIE
  const ctxPie = document.getElementById('pieChart').getContext('2d');
  if (pieInst) pieInst.destroy();

  pieInst = new Chart(ctxPie, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: '#fff',
        borderWidth: 2
      }]
    },
    options: {
      cutout: '70%',
      plugins: {
        legend: { position: 'right' }
      }
    }
  });

  // BAR
  const mLabels = [], totals = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);

    mLabels.push(d.toLocaleDateString('en-IN', { month: 'short' }));

    totals.push(
      expenses
        .filter(e => new Date(e.date).getMonth() === d.getMonth())
        .reduce((s, e) => s + e.amount, 0)
    );
  }

  const ctxBar = document.getElementById('monthlyChart').getContext('2d');
  if (monthInst) monthInst.destroy();

  monthInst = new Chart(ctxBar, {
    type: 'bar',
    data: {
      labels: mLabels,
      datasets: [{
        data: totals,
        backgroundColor: (ctx) =>
          ctx.dataIndex === 5 ? '#6366f1' : '#e2e8f0',
        borderRadius: 12
      }]
    },
    options: {
      animation: { duration: 800 },
      plugins: { legend: { display: false } }
    }
  });
}