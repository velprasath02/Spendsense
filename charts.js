let pieInst = null, monthInst = null;

// Global Chart configurations
Chart.defaults.color = '#9ca3af';
Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";
Chart.defaults.font.size = 11;
Chart.defaults.font.weight = '600';

const CC = {
  Food: '#10b981',        // Emerald
  Transport: '#3b82f6',   // Blue
  Shopping: '#f43f5e',    // Rose
  Bills: '#f59e0b',       // Amber
  Entertainment: '#8b5cf6', // Violet
  Health: '#06b6d4',      // Cyan
  Education: '#6366f1',   // Indigo
  Other: '#64748b',       // Slate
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
      return diff >= 0 && diff <= 7;
    }

    // Default: Filter by selected month and current year
    return d.getMonth() === currentMonthIndex && d.getFullYear() === now.getFullYear();
  });

  const ct = {};
  filtered.forEach(e => {
    ct[e.category] = (ct[e.category] || 0) + e.amount;
  });

  const labels = Object.keys(ct);
  const data = Object.values(ct);

  const colors = labels.map(l => CC[l] || '#64748b');

  // fallback if no data
  const hasData = labels.length > 0;
  const chartLabels = hasData ? labels : ["No Data"];
  const chartData = hasData ? data : [1];
  const chartColors = hasData ? colors : ['rgba(255, 255, 255, 0.05)'];

  // ── 1. DOUGHNUT CHART ─────────────────────────────
  const ctxPie = document.getElementById('pieChart').getContext('2d');
  if (pieInst) pieInst.destroy();

  pieInst = new Chart(ctxPie, {
    type: 'doughnut',
    data: {
      labels: chartLabels,
      datasets: [{
        data: chartData,
        backgroundColor: chartColors,
        borderColor: '#111827', // Match solid card background
        borderWidth: 2,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#cbd5e1',
            padding: 14,
            usePointStyle: true,
            pointStyle: 'circle',
            font: {
              size: 11,
              weight: '600'
            }
          }
        },
        tooltip: {
          backgroundColor: '#1f2937',
          titleColor: '#f3f4f6',
          bodyColor: '#cbd5e1',
          borderColor: 'rgba(255, 255, 255, 0.08)',
          borderWidth: 1,
          padding: 10,
          displayColors: true,
          boxWidth: 8,
          boxHeight: 8,
          callbacks: {
            label: function(context) {
              if (!hasData) return " No data this period";
              const val = context.raw;
              return ` Spent: ₹${val.toLocaleString('en-IN')}`;
            }
          }
        }
      }
    }
  });

  // ── 2. BAR CHART ──────────────────────────────────
  const mLabels = [], totals = [];
  
  // Calculate expenses for last 6 months
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);

    mLabels.push(d.toLocaleDateString('en-IN', { month: 'short' }));

    const mTotal = expenses
      .filter(e => {
        const expDate = new Date(e.date);
        return expDate.getMonth() === d.getMonth() && expDate.getFullYear() === d.getFullYear();
      })
      .reduce((s, e) => s + e.amount, 0);
      
    totals.push(mTotal);
  }

  const ctxBar = document.getElementById('monthlyChart').getContext('2d');
  if (monthInst) monthInst.destroy();

  monthInst = new Chart(ctxBar, {
    type: 'bar',
    data: {
      labels: mLabels,
      datasets: [{
        data: totals,
        backgroundColor: (ctx) => {
          // Highlight the current month bar with a bright gradient/primary color
          return ctx.dataIndex === 5 ? '#6366f1' : 'rgba(99, 102, 241, 0.25)';
        },
        hoverBackgroundColor: (ctx) => {
          return ctx.dataIndex === 5 ? '#4f46e5' : 'rgba(99, 102, 241, 0.45)';
        },
        borderRadius: 6,
        borderWidth: 0,
        barPercentage: 0.55
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 800 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1f2937',
          titleColor: '#f3f4f6',
          bodyColor: '#cbd5e1',
          borderColor: 'rgba(255, 255, 255, 0.08)',
          borderWidth: 1,
          padding: 10,
          displayColors: false,
          callbacks: {
            label: function(context) {
              const val = context.raw;
              return ` Total Spend: ₹${val.toLocaleString('en-IN')}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: {
            display: false
          },
          ticks: {
            color: '#9ca3af'
          }
        },
        y: {
          grid: {
            color: 'rgba(255, 255, 255, 0.04)',
            lineWidth: 1
          },
          border: {
            dash: [4, 4]
          },
          ticks: {
            color: '#9ca3af',
            callback: function(value) {
              if (value >= 1000) return '₹' + (value / 1000) + 'k';
              return '₹' + value;
            }
          }
        }
      }
    }
  });
}