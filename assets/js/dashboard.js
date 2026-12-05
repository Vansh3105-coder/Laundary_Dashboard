/**
 * LaundryDesk Executive Dashboard Controller
 */
(function (LD) {
  let selectedPG = 'all';
  let selectedPeriod = 'weekly';
  let revenueChartInstance = null;
  let pgChartInstance = null;

  const PG_COLORS = ['#4338CA', '#0D9488', '#FB7185', '#F59E0B', '#7C3AED', '#0EA5E9'];

  function getGreeting() {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  }

  function populatePGFilter() {
    const select = document.getElementById('dash-pg-filter');
    if (!select) return;
    const pgs = LD.Storage.getPGs();
    select.innerHTML = '<option value="all">All PGs</option>' +
      pgs.map(p => `<option value="${p.id}">${LD.UI.escapeHTML(p.name)}</option>`).join('');
    select.value = selectedPG;
  }

  function renderGreeting() {
    const settings = LD.Storage.getSettings();
    const firstName = (settings.operatorName || 'Operator').split(' ')[0];
    const greetEl = document.getElementById('dash-greeting');
    const dateSubEl = document.getElementById('dash-date-sub');
    if (greetEl) {
      greetEl.textContent = `${getGreeting()}, ${firstName}!`;
    }
    if (dateSubEl) {
      dateSubEl.textContent = new Date().toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }
  }

  function getFilteredState() {
    const data = LD.Storage.getAll();
    const pgFilter = (item) => selectedPG === 'all' || item.pgId === selectedPG;

    return {
      data,
      pgs: selectedPG === 'all' ? data.pgs : data.pgs.filter(p => p.id === selectedPG),
      customers: data.customers.filter(pgFilter),
      orders: data.orders.filter(pgFilter),
      payments: data.payments.filter(pgFilter)
    };
  }

  function renderKPIs(state) {
    const totalRevenue = state.orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const totalCollected = state.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const totalOutstanding = Math.max(0, totalRevenue - totalCollected);
    const pendingOrders = state.orders.filter(o => o.status !== 'Delivered');
    const readyOrders = state.orders.filter(o => o.status === 'Ready');

    const customersWithDues = state.customers.filter(c => LD.Storage.getCustomerFinancials(c.id, state.data).outstanding > 0);

    // Period comparison: recent 14 days vs prior 14 days
    const now = new Date();
    let recent14 = 0;
    let prior14 = 0;
    state.orders.forEach(o => {
      const diffDays = Math.floor((now - new Date(o.dateReceived + 'T00:00:00')) / 86400000);
      if (diffDays <= 14) recent14 += Number(o.totalAmount || 0);
      else if (diffDays <= 28) prior14 += Number(o.totalAmount || 0);
    });
    const revDelta = prior14 > 0 ? Math.round(((recent14 - prior14) / prior14) * 100) : 12;

    LD.UI.animateCounter(document.getElementById('kpi-revenue'), totalRevenue, true);
    LD.UI.animateCounter(document.getElementById('kpi-outstanding'), totalOutstanding, true);
    LD.UI.animateCounter(document.getElementById('kpi-customers'), state.customers.length, false);
    LD.UI.animateCounter(document.getElementById('kpi-pending'), pendingOrders.length, false);

    const revTrendEl = document.getElementById('kpi-revenue-trend');
    if (revTrendEl) {
      const isUp = revDelta >= 0;
      revTrendEl.className = `trend-pill ${isUp ? 'trend-up' : 'trend-down'}`;
      revTrendEl.innerHTML = `<i data-lucide="${isUp ? 'trending-up' : 'trending-down'}" style="width:13px;height:13px;"></i> ${isUp ? '+' : ''}${revDelta}%`;
    }
    const revSubEl = document.getElementById('kpi-revenue-sub');
    if (revSubEl) revSubEl.textContent = `${LD.UI.formatCurrency(totalCollected)} collected`;

    const outSubEl = document.getElementById('kpi-outstanding-sub');
    if (outSubEl) outSubEl.textContent = `${customersWithDues.length} account${customersWithDues.length === 1 ? '' : 's'} with dues`;

    const custSubEl = document.getElementById('kpi-customers-sub');
    if (custSubEl) {
      custSubEl.textContent = selectedPG === 'all'
        ? `Across ${state.data.pgs.filter(p => p.status === 'active').length} active PGs`
        : state.pgs[0]?.name || 'Selected PG';
    }

    const pendSubEl = document.getElementById('kpi-pending-sub');
    if (pendSubEl) pendSubEl.textContent = `${readyOrders.length} ready for delivery`;
  }

  function getChartColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      grid: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(32,33,58,0.06)',
      tick: isDark ? '#9BA0C4' : '#85869A',
      tooltipBg: isDark ? '#1F223D' : '#20213A'
    };
  }

  function renderRevenueChart(state) {
    const canvas = document.getElementById('revenueChart');
    if (!canvas || typeof Chart === 'undefined') return;
    if (revenueChartInstance) revenueChartInstance.destroy();

    const labels = [];
    const billedSeries = [];
    const collectedSeries = [];
    const today = new Date();

    if (selectedPeriod === 'weekly') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const iso = d.toISOString().split('T')[0];
        labels.push(d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }));
        billedSeries.push(state.orders.filter(o => o.dateReceived === iso).reduce((s, o) => s + o.totalAmount, 0));
        collectedSeries.push(state.payments.filter(p => p.date === iso).reduce((s, p) => s + p.amount, 0));
      }
    } else {
      // 4 weekly buckets covering the past 28 days
      for (let w = 3; w >= 0; w--) {
        const start = new Date(today);
        start.setDate(today.getDate() - (w + 1) * 7 + 1);
        const end = new Date(today);
        end.setDate(today.getDate() - w * 7);
        const startISO = start.toISOString().split('T')[0];
        const endISO = end.toISOString().split('T')[0];
        labels.push(`${start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`);
        billedSeries.push(state.orders.filter(o => o.dateReceived >= startISO && o.dateReceived <= endISO).reduce((s, o) => s + o.totalAmount, 0));
        collectedSeries.push(state.payments.filter(p => p.date >= startISO && p.date <= endISO).reduce((s, p) => s + p.amount, 0));
      }
    }

    const ctx = canvas.getContext('2d');
    const gradIndigo = ctx.createLinearGradient(0, 0, 0, 260);
    gradIndigo.addColorStop(0, 'rgba(67, 56, 202, 0.28)');
    gradIndigo.addColorStop(1, 'rgba(67, 56, 202, 0.01)');

    const gradTeal = ctx.createLinearGradient(0, 0, 0, 260);
    gradTeal.addColorStop(0, 'rgba(13, 148, 136, 0.25)');
    gradTeal.addColorStop(1, 'rgba(13, 148, 136, 0.01)');

    const palette = getChartColors();

    revenueChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Billed Revenue',
            data: billedSeries,
            borderColor: '#4338CA',
            backgroundColor: gradIndigo,
            borderWidth: 3,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: '#4338CA',
            tension: 0.36,
            fill: true
          },
          {
            label: 'Payments Collected',
            data: collectedSeries,
            borderColor: '#0D9488',
            backgroundColor: gradTeal,
            borderWidth: 3,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: '#0D9488',
            tension: 0.36,
            fill: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              color: palette.tick,
              font: { family: 'Inter', weight: '600', size: 12 }
            }
          },
          tooltip: {
            backgroundColor: palette.tooltipBg,
            padding: 12,
            cornerRadius: 10,
            callbacks: {
              label: (ctxItem) => ` ${ctxItem.dataset.label}: ${LD.UI.formatCurrency(ctxItem.parsed.y)}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: palette.tick, font: { family: 'Inter', size: 11 } }
          },
          y: {
            beginAtZero: true,
            grid: { color: palette.grid },
            ticks: {
              color: palette.tick,
              font: { family: 'Inter', size: 11 },
              callback: (v) => LD.UI.formatCurrency(v)
            }
          }
        }
      }
    });
  }

  function renderPGComparison(state) {
    const canvas = document.getElementById('pgComparisonChart');
    const breakdownEl = document.getElementById('revenue-breakdown-list');
    if (!canvas || typeof Chart === 'undefined') return;
    if (pgChartInstance) pgChartInstance.destroy();

    const pgItems = state.data.pgs.map((pg, idx) => {
      const stats = LD.Storage.getPGStats(pg.id, state.data);
      return {
        id: pg.id,
        name: pg.name,
        revenue: stats.totalBilled,
        collected: stats.totalCollected,
        color: PG_COLORS[idx % PG_COLORS.length]
      };
    });

    const filteredItems = selectedPG === 'all' ? pgItems : pgItems.filter(p => p.id === selectedPG);
    const totalAll = filteredItems.reduce((s, p) => s + p.revenue, 0) || 1;
    const palette = getChartColors();

    pgChartInstance = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: filteredItems.map(p => p.name),
        datasets: [{
          data: filteredItems.map(p => p.revenue),
          backgroundColor: filteredItems.map(p => p.color),
          borderWidth: 0,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: palette.tooltipBg,
            padding: 10,
            cornerRadius: 10,
            callbacks: {
              label: (ctxItem) => ` ${ctxItem.label}: ${LD.UI.formatCurrency(ctxItem.parsed)}`
            }
          }
        }
      }
    });

    if (breakdownEl) {
      breakdownEl.innerHTML = filteredItems.map(item => {
        const pct = Math.round((item.revenue / totalAll) * 100);
        return `
          <div>
            <div class="flex items-center justify-between fs-xs mb-1">
              <span class="flex items-center gap-1 fw-600 truncate">
                <span style="width:9px;height:9px;border-radius:3px;background:${item.color};display:inline-block;flex-shrink:0;"></span>
                ${LD.UI.escapeHTML(item.name)}
              </span>
              <span class="num fw-700">${LD.UI.formatCurrency(item.revenue)} <span class="text-muted fw-500">(${pct}%)</span></span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%;background:${item.color};"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function renderActivityLists(state) {
    const recentOrdersEl = document.getElementById('recent-orders-list');
    const pendingDelEl = document.getElementById('pending-deliveries-list');
    const recentPayEl = document.getElementById('recent-payments-list');
    const outCustEl = document.getElementById('outstanding-customers-list');

    const getCustomer = (id) => state.data.customers.find(c => c.id === id);
    const getPG = (id) => state.data.pgs.find(p => p.id === id);

    // 1. Recent Orders
    const sortedOrders = state.orders.slice().sort((a, b) => b.dateReceived.localeCompare(a.dateReceived) || b.id.localeCompare(a.id)).slice(0, 5);
    if (recentOrdersEl) {
      if (!sortedOrders.length) {
        recentOrdersEl.innerHTML = `<div class="empty-state"><p>No laundry orders found for this selection.</p></div>`;
      } else {
        recentOrdersEl.innerHTML = sortedOrders.map(o => {
          const c = getCustomer(o.customerId);
          const pg = getPG(o.pgId);
          return `
            <div class="activity-item">
              <div class="flex items-center gap-2" style="min-width:0;">
                <div class="activity-avatar" style="background:var(--lavender);color:var(--indigo);">${LD.UI.getInitials(c?.name)}</div>
                <div style="min-width:0;">
                  <div class="fw-600 fs-sm truncate">${LD.UI.escapeHTML(c ? c.name : 'Unknown')} <span class="text-muted fw-500">(${LD.UI.escapeHTML(o.id)})</span></div>
                  <div class="fs-xs text-muted truncate">${LD.UI.escapeHTML(pg ? pg.name : '')} &bull; ${o.totalItems} pcs &bull; ${LD.UI.formatDate(o.dateReceived)}</div>
                </div>
              </div>
              <div class="flex items-center gap-2" style="flex-shrink:0;">
                <span class="num fw-700 fs-sm">${LD.UI.formatCurrency(o.totalAmount)}</span>
                ${LD.UI.statusBadge(o.status)}
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // 2. Pending Deliveries with one-click status advance
    const pendingList = state.orders.filter(o => o.status !== 'Delivered')
      .sort((a, b) => a.expectedDelivery.localeCompare(b.expectedDelivery))
      .slice(0, 5);

    const nextStageMap = { Received: 'Washing', Washing: 'Ready', Ready: 'Delivered' };

    if (pendingDelEl) {
      if (!pendingList.length) {
        pendingDelEl.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="check-check"></i></div><h4>All caught up!</h4><p>Every order for this selection has been delivered.</p></div>`;
      } else {
        pendingDelEl.innerHTML = pendingList.map(o => {
          const c = getCustomer(o.customerId);
          const nextStage = nextStageMap[o.status] || 'Delivered';
          return `
            <div class="activity-item">
              <div style="min-width:0;">
                <div class="fw-600 fs-sm truncate">${LD.UI.escapeHTML(o.id)} &bull; ${LD.UI.escapeHTML(c ? c.name : 'Customer')}</div>
                <div class="fs-xs text-muted">Room ${LD.UI.escapeHTML(c ? c.room : '—')} &bull; Due ${LD.UI.formatDate(o.expectedDelivery)}</div>
              </div>
              <div class="flex items-center gap-2" style="flex-shrink:0;">
                ${LD.UI.statusBadge(o.status)}
                <button type="button" class="btn btn-soft btn-sm" data-advance-order="${o.id}" data-next-status="${nextStage}" title="Advance to ${nextStage}">
                  Mark ${nextStage}
                </button>
              </div>
            </div>
          `;
        }).join('');

        pendingDelEl.querySelectorAll('[data-advance-order]').forEach(btn => {
          btn.addEventListener('click', () => {
            const oid = btn.dataset.advanceOrder;
            const nextStatus = btn.dataset.nextStatus;
            LD.Storage.updateOrderStatus(oid, nextStatus);
            LD.UI.showToast('Order Updated', `${oid} moved to ${nextStatus}.`);
            if (LD.Navigation) LD.Navigation.renderShell();
            renderDashboard();
          });
        });
      }
    }

    // 3. Recent Payments
    const recentPayments = state.payments.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    if (recentPayEl) {
      if (!recentPayments.length) {
        recentPayEl.innerHTML = `<div class="empty-state"><p>No payments recorded yet.</p></div>`;
      } else {
        recentPayEl.innerHTML = recentPayments.map(p => {
          const c = getCustomer(p.customerId);
          return `
            <div class="activity-item">
              <div class="flex items-center gap-2" style="min-width:0;">
                <div class="activity-avatar" style="background:var(--mint);color:var(--teal-dark);"><i data-lucide="arrow-down-left" style="width:17px;height:17px;"></i></div>
                <div style="min-width:0;">
                  <div class="fw-600 fs-sm truncate">${LD.UI.escapeHTML(c ? c.name : 'Customer')}</div>
                  <div class="fs-xs text-muted">${LD.UI.formatDate(p.date)} ${p.reference ? '&bull; ' + LD.UI.escapeHTML(p.reference) : ''}</div>
                </div>
              </div>
              <div class="flex items-center gap-2" style="flex-shrink:0;">
                ${LD.UI.statusBadge(p.method)}
                <span class="num fw-700 fs-sm text-teal">+${LD.UI.formatCurrency(p.amount)}</span>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // 4. Customers With Outstanding Balances
    const duesCustomers = state.customers
      .map(c => ({ customer: c, fin: LD.Storage.getCustomerFinancials(c.id, state.data) }))
      .filter(row => row.fin.outstanding > 0)
      .sort((a, b) => b.fin.outstanding - a.fin.outstanding)
      .slice(0, 5);

    if (outCustEl) {
      if (!duesCustomers.length) {
        outCustEl.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="sparkles"></i></div><h4>Zero Outstanding Dues</h4><p>All customer accounts are settled in full.</p></div>`;
      } else {
        outCustEl.innerHTML = duesCustomers.map(({ customer, fin }) => {
          const pg = getPG(customer.pgId);
          return `
            <div class="activity-item">
              <div class="flex items-center gap-2" style="min-width:0;">
                <div class="activity-avatar" style="background:var(--peach);color:var(--coral-dark);">${LD.UI.getInitials(customer.name)}</div>
                <div style="min-width:0;">
                  <div class="fw-600 fs-sm truncate">${LD.UI.escapeHTML(customer.name)}</div>
                  <div class="fs-xs text-muted truncate">Room ${LD.UI.escapeHTML(customer.room)} &bull; ${LD.UI.escapeHTML(pg ? pg.name : '')}</div>
                </div>
              </div>
              <div class="flex items-center gap-2" style="flex-shrink:0;">
                <span class="num fw-700 fs-sm text-coral">${LD.UI.formatCurrency(fin.outstanding)}</span>
                <a href="pages/payments.html?action=new&customerId=${encodeURIComponent(customer.id)}" class="btn btn-teal btn-sm">Collect</a>
              </div>
            </div>
          `;
        }).join('');
      }
    }
  }

  function renderDashboard() {
    const state = getFilteredState();
    renderGreeting();
    renderKPIs(state);
    renderRevenueChart(state);
    renderPGComparison(state);
    renderActivityLists(state);
    LD.UI.refreshIcons();
  }

  document.addEventListener('DOMContentLoaded', () => {
    populatePGFilter();
    renderDashboard();

    const pgSelect = document.getElementById('dash-pg-filter');
    if (pgSelect) {
      pgSelect.addEventListener('change', () => {
        selectedPG = pgSelect.value;
        renderDashboard();
      });
    }

    document.querySelectorAll('#revenue-period-tabs .tab-pill').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#revenue-period-tabs .tab-pill').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        selectedPeriod = tab.dataset.period;
        renderRevenueChart(getFilteredState());
      });
    });

    window.addEventListener('laundrydesk:theme-changed', () => {
      const state = getFilteredState();
      renderRevenueChart(state);
      renderPGComparison(state);
    });
  });
})(window.LaundryDesk);