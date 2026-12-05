/**
 * LaundryDesk Reports & Analytics Controller
 * Computes accurate daily/weekly/monthly revenue, collections, expenses,
 * net earnings, PG comparisons, customer billing ledgers, and CSV exports.
 */
(function (LD) {
  let pgRevChart = null;
  let payMethodChart = null;

  function populatePGFilter() {
    const select = document.getElementById('rep-pg-filter');
    if (!select) return;
    const pgs = LD.Storage.getPGs();
    select.innerHTML = '<option value="all">All PGs</option>' +
      pgs.map(p => `<option value="${p.id}">${LD.UI.escapeHTML(p.name)}</option>`).join('');
  }

  function getDateBounds() {
    const preset = document.getElementById('rep-range')?.value || '30';
    const today = new Date();
    const endISO = today.toISOString().split('T')[0];

    if (preset === 'all') {
      return { start: '0000-01-01', end: '9999-12-31', label: 'All Time' };
    }
    if (preset === 'custom') {
      const start = document.getElementById('rep-start-date')?.value || '0000-01-01';
      const end = document.getElementById('rep-end-date')?.value || '9999-12-31';
      return { start, end, label: `${start} to ${end}` };
    }
    const days = parseInt(preset, 10) || 30;
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - (days - 1));
    return {
      start: startDate.toISOString().split('T')[0],
      end: endISO,
      label: `Last ${days} Days`
    };
  }

  function computeReportData() {
    const data = LD.Storage.getAll();
    const pgId = document.getElementById('rep-pg-filter')?.value || 'all';
    const bounds = getDateBounds();

    const inRange = (dateStr) => dateStr >= bounds.start && dateStr <= bounds.end;
    const matchesPG = (item) => pgId === 'all' || item.pgId === pgId;

    // Velocity metrics (always PG-scoped, fixed calendar windows)
    const todayISO = LD.UI.todayISO();
    const d7 = new Date();
    d7.setDate(d7.getDate() - 6);
    const weekStartISO = d7.toISOString().split('T')[0];
    const d30 = new Date();
    d30.setDate(d30.getDate() - 29);
    const monthStartISO = d30.toISOString().split('T')[0];

    const pgOrdersAll = data.orders.filter(matchesPG);
    const dailyRevenue = pgOrdersAll.filter(o => o.dateReceived === todayISO).reduce((s, o) => s + o.totalAmount, 0);
    const weeklyRevenue = pgOrdersAll.filter(o => o.dateReceived >= weekStartISO).reduce((s, o) => s + o.totalAmount, 0);
    const monthlyRevenue = pgOrdersAll.filter(o => o.dateReceived >= monthStartISO).reduce((s, o) => s + o.totalAmount, 0);

    // Date-range + PG scoped metrics
    const orders = data.orders.filter(o => matchesPG(o) && inRange(o.dateReceived));
    const payments = data.payments.filter(p => matchesPG(p) && inRange(p.date));
    const expenses = data.expenses.filter(e => {
      if (!inRange(e.date)) return false;
      if (pgId === 'all') return true;
      return e.pgId === pgId;
    });

    const totalBilled = orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const totalCollections = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const clothesProcessed = orders.reduce((s, o) => s + Number(o.totalItems || 0), 0);
    const outstandingBalances = Math.max(0, totalBilled - totalCollections);
    const netEarnings = totalCollections - totalExpenses;

    // PG-wise rows
    const targetPGs = pgId === 'all' ? data.pgs : data.pgs.filter(p => p.id === pgId);
    const pgRows = targetPGs.map(pg => {
      const pOrders = orders.filter(o => o.pgId === pg.id);
      const pPays = payments.filter(p => p.pgId === pg.id);
      const billed = pOrders.reduce((s, o) => s + o.totalAmount, 0);
      const collected = pPays.reduce((s, p) => s + p.amount, 0);
      const outstanding = Math.max(0, billed - collected);
      const clothes = pOrders.reduce((s, o) => s + o.totalItems, 0);
      const pct = billed > 0 ? Math.min(100, Math.round((collected / billed) * 100)) : 100;
      return {
        pg,
        orderCount: pOrders.length,
        clothes,
        billed,
        collected,
        outstanding,
        collectionRate: pct
      };
    }).sort((a, b) => b.billed - a.billed);

    // Customer-wise rows
    const targetCustomers = data.customers.filter(c => pgId === 'all' || c.pgId === pgId);
    const customerRows = targetCustomers.map(c => {
      const pg = data.pgs.find(p => p.id === c.pgId);
      const cOrders = orders.filter(o => o.customerId === c.id);
      const cPays = payments.filter(p => p.customerId === c.id);
      const billed = cOrders.reduce((s, o) => s + o.totalAmount, 0);
      const paid = cPays.reduce((s, p) => s + p.amount, 0);
      const balance = Math.max(0, billed - paid);
      const clothes = cOrders.reduce((s, o) => s + o.totalItems, 0);
      return {
        customer: c,
        pg,
        orderCount: cOrders.length,
        clothes,
        billed,
        paid,
        balance
      };
    }).sort((a, b) => b.billed - a.billed);

    // Payment method totals
    const methodTotals = { UPI: 0, Cash: 0, 'Bank Transfer': 0, Other: 0 };
    payments.forEach(p => {
      const key = methodTotals[p.method] !== undefined ? p.method : 'Other';
      methodTotals[key] += Number(p.amount || 0);
    });

    return {
      bounds,
      pgId,
      dailyRevenue,
      weeklyRevenue,
      monthlyRevenue,
      clothesProcessed,
      totalBilled,
      totalCollections,
      outstandingBalances,
      totalExpenses,
      netEarnings,
      orders,
      payments,
      expenses,
      pgRows,
      customerRows,
      methodTotals
    };
  }

  function renderKPIs(rep) {
    LD.UI.animateCounter(document.getElementById('rep-daily'), rep.dailyRevenue, true, 460);
    LD.UI.animateCounter(document.getElementById('rep-weekly'), rep.weeklyRevenue, true, 460);
    LD.UI.animateCounter(document.getElementById('rep-monthly'), rep.monthlyRevenue, true, 460);
    LD.UI.animateCounter(document.getElementById('rep-clothes'), rep.clothesProcessed, false, 460);

    LD.UI.animateCounter(document.getElementById('rep-collections'), rep.totalCollections, true, 460);
    LD.UI.animateCounter(document.getElementById('rep-outstanding'), rep.outstandingBalances, true, 460);
    LD.UI.animateCounter(document.getElementById('rep-expenses'), rep.totalExpenses, true, 460);

    const netEl = document.getElementById('rep-net');
    if (netEl) {
      netEl.textContent = LD.UI.formatCurrency(rep.netEarnings);
      netEl.classList.toggle('text-teal', rep.netEarnings >= 0);
      netEl.classList.toggle('text-coral', rep.netEarnings < 0);
    }
  }

  function renderCharts(rep) {
    if (typeof Chart === 'undefined') return;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(32,33,58,0.06)';
    const tickColor = isDark ? '#9BA0C4' : '#85869A';
    const tooltipBg = isDark ? '#1F223D' : '#20213A';

    // 1. PG Revenue vs Collection Bar Chart
    const pgCanvas = document.getElementById('repPgRevenueChart');
    if (pgCanvas) {
      if (pgRevChart) pgRevChart.destroy();
      pgRevChart = new Chart(pgCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: rep.pgRows.map(r => r.pg.name.replace(/ PG$| Hostel & PG$/, '')),
          datasets: [
            {
              label: 'Billed Revenue',
              data: rep.pgRows.map(r => r.billed),
              backgroundColor: '#4338CA',
              borderRadius: 8,
              barPercentage: 0.7
            },
            {
              label: 'Collected',
              data: rep.pgRows.map(r => r.collected),
              backgroundColor: '#0D9488',
              borderRadius: 8,
              barPercentage: 0.7
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'top',
              align: 'end',
              labels: { usePointStyle: true, boxWidth: 8, color: tickColor }
            },
            tooltip: {
              backgroundColor: tooltipBg,
              padding: 10,
              cornerRadius: 10,
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${LD.UI.formatCurrency(ctx.parsed.y)}`
              }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: tickColor } },
            y: {
              beginAtZero: true,
              grid: { color: gridColor },
              ticks: { color: tickColor, callback: (v) => LD.UI.formatCurrency(v) }
            }
          }
        }
      });
    }

    // 2. Payment Method Doughnut
    const payCanvas = document.getElementById('repPaymentMethodChart');
    if (payCanvas) {
      if (payMethodChart) payMethodChart.destroy();
      const labels = Object.keys(rep.methodTotals);
      const values = Object.values(rep.methodTotals);
      payMethodChart = new Chart(payCanvas.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{
            data: values,
            backgroundColor: ['#4338CA', '#0D9488', '#7C3AED', '#FB7185'],
            borderWidth: 0,
            hoverOffset: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { usePointStyle: true, padding: 16, color: tickColor, font: { weight: '600' } }
            },
            tooltip: {
              backgroundColor: tooltipBg,
              padding: 10,
              cornerRadius: 10,
              callbacks: {
                label: (ctx) => ` ${ctx.label}: ${LD.UI.formatCurrency(ctx.parsed)}`
              }
            }
          }
        }
      });
    }
  }

  function renderTables(rep) {
    const pgTbody = document.getElementById('rep-pg-tbody');
    if (pgTbody) {
      if (!rep.pgRows.length) {
        pgTbody.innerHTML = `<tr><td colspan="7" class="text-muted fs-sm" style="text-align:center;padding:1.5rem;">No PG data available.</td></tr>`;
      } else {
        pgTbody.innerHTML = rep.pgRows.map(r => `
          <tr>
            <td class="fw-700">${LD.UI.escapeHTML(r.pg.name)}</td>
            <td class="table-num">${r.orderCount}</td>
            <td class="table-num">${r.clothes} pcs</td>
            <td class="table-num fw-600">${LD.UI.formatCurrency(r.billed)}</td>
            <td class="table-num fw-600 text-teal">${LD.UI.formatCurrency(r.collected)}</td>
            <td class="table-num fw-700 ${r.outstanding > 0 ? 'text-coral' : 'text-muted'}">${LD.UI.formatCurrency(r.outstanding)}</td>
            <td style="min-width:130px;">
              <div class="flex items-center gap-2">
                <div class="progress-track" style="flex:1;">
                  <div class="progress-fill teal" style="width:${r.collectionRate}%;"></div>
                </div>
                <span class="num fs-xs fw-700">${r.collectionRate}%</span>
              </div>
            </td>
          </tr>
        `).join('');
      }
    }

    const custTbody = document.getElementById('rep-customer-tbody');
    if (custTbody) {
      if (!rep.customerRows.length) {
        custTbody.innerHTML = `<tr><td colspan="7" class="text-muted fs-sm" style="text-align:center;padding:1.5rem;">No customer billing records in this filter.</td></tr>`;
      } else {
        custTbody.innerHTML = rep.customerRows.map(r => `
          <tr>
            <td>
              <div class="fw-600 fs-sm">${LD.UI.escapeHTML(r.customer.name)}</div>
              <div class="fs-xs text-muted">${LD.UI.escapeHTML(r.customer.phone)}</div>
            </td>
            <td>
              <div class="fs-sm">${LD.UI.escapeHTML(r.pg ? r.pg.name : '—')}</div>
              <div class="fs-xs text-muted">Room ${LD.UI.escapeHTML(r.customer.room)}</div>
            </td>
            <td class="table-num">${r.orderCount}</td>
            <td class="table-num">${r.clothes} pcs</td>
            <td class="table-num fw-600">${LD.UI.formatCurrency(r.billed)}</td>
            <td class="table-num fw-600 text-teal">${LD.UI.formatCurrency(r.paid)}</td>
            <td class="table-num fw-700 ${r.balance > 0 ? 'text-coral' : 'text-teal'}">${LD.UI.formatCurrency(r.balance)}</td>
          </tr>
        `).join('');
      }
    }
  }

  function renderReports() {
    const rep = computeReportData();
    renderKPIs(rep);
    renderCharts(rep);
    renderTables(rep);
    LD.UI.refreshIcons();
    return rep;
  }

  document.addEventListener('DOMContentLoaded', () => {
    populatePGFilter();

    const startInp = document.getElementById('rep-start-date');
    const endInp = document.getElementById('rep-end-date');
    const rangeSel = document.getElementById('rep-range');
    const pgSel = document.getElementById('rep-pg-filter');

    if (startInp && endInp) {
      const d = new Date();
      d.setDate(d.getDate() - 29);
      startInp.value = d.toISOString().split('T')[0];
      endInp.value = LD.UI.todayISO();
    }

    renderReports();

    if (rangeSel) {
      rangeSel.addEventListener('change', () => {
        const isCustom = rangeSel.value === 'custom';
        startInp && startInp.classList.toggle('hidden', !isCustom);
        endInp && endInp.classList.toggle('hidden', !isCustom);
        renderReports();
      });
    }

    [startInp, endInp, pgSel].forEach(el => {
      if (el) el.addEventListener('change', renderReports);
    });

    // CSV Export: Customer-Wise Billing
    const custCsvBtn = document.getElementById('btn-export-customers-csv');
    if (custCsvBtn) {
      custCsvBtn.addEventListener('click', () => {
        const rep = computeReportData();
        const headers = ['Customer Name', 'Phone', 'PG Name', 'Room', 'Orders', 'Clothes Processed', 'Total Billed (INR)', 'Total Paid (INR)', 'Balance Due (INR)'];
        const rows = rep.customerRows.map(r => [
          r.customer.name,
          r.customer.phone,
          r.pg ? r.pg.name : '',
          r.customer.room,
          r.orderCount,
          r.clothes,
          r.billed,
          r.paid,
          r.balance
        ]);
        LD.UI.exportCSV(`laundrydesk-customer-billing-${LD.UI.todayISO()}.csv`, headers, rows);
      });
    }

    // CSV Export: Full Financial & PG Performance Report
    const fullCsvBtn = document.getElementById('btn-export-report-csv');
    if (fullCsvBtn) {
      fullCsvBtn.addEventListener('click', () => {
        const rep = computeReportData();
        const headers = ['Section', 'Name / Metric', 'Orders', 'Clothes', 'Billed / Amount (INR)', 'Collected (INR)', 'Outstanding (INR)', 'Collection %'];
        const rows = [
          ['SUMMARY', `Period: ${rep.bounds.label}`, rep.orders.length, rep.clothesProcessed, rep.totalBilled, rep.totalCollections, rep.outstandingBalances, ''],
          ['SUMMARY', 'Total Expenses', '', '', rep.totalExpenses, '', '', ''],
          ['SUMMARY', 'Net Earnings (Collections - Expenses)', '', '', rep.netEarnings, '', '', ''],
          ...rep.pgRows.map(r => [
            'PG PERFORMANCE',
            r.pg.name,
            r.orderCount,
            r.clothes,
            r.billed,
            r.collected,
            r.outstanding,
            `${r.collectionRate}%`
          ])
        ];
        LD.UI.exportCSV(`laundrydesk-financial-report-${LD.UI.todayISO()}.csv`, headers, rows);
      });
    }

    window.addEventListener('laundrydesk:theme-changed', renderReports);
  });
})(window.LaundryDesk);