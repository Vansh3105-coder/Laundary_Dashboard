/**
 * LaundryDesk Expense Management Controller
 * Handles operational expense CRUD, PG & category filtering, pagination,
 * and Chart.js category breakdown visualization.
 */
(function (LD) {
  let currentPage = 1;
  const PAGE_SIZE = 8;
  let categoryChartInstance = null;

  const CATEGORIES = [
    'Detergent',
    'Electricity',
    'Water',
    'Transportation',
    'Equipment',
    'Maintenance',
    'Other'
  ];

  const CATEGORY_COLORS = {
    Detergent: '#4338CA',
    Electricity: '#F59E0B',
    Water: '#0EA5E9',
    Transportation: '#7C3AED',
    Equipment: '#0D9488',
    Maintenance: '#FB7185',
    Other: '#85869A'
  };

  function populatePGFilter() {
    const select = document.getElementById('exp-pg-filter');
    if (!select) return;
    const pgs = LD.Storage.getPGs();
    const prev = select.value || 'all';
    select.innerHTML =
      '<option value="all">All PGs &amp; General</option>' +
      '<option value="general">General / Shop-Wide</option>' +
      pgs.map(p => `<option value="${p.id}">${LD.UI.escapeHTML(p.name)}</option>`).join('');
    select.value = prev;
  }

  function getFilteredExpenses() {
    const data = LD.Storage.getAll();
    const q = (document.getElementById('exp-search')?.value || '').trim().toLowerCase();
    const cat = document.getElementById('exp-cat-filter')?.value || 'all';
    const pgVal = document.getElementById('exp-pg-filter')?.value || 'all';

    let list = data.expenses.map(e => ({
      expense: e,
      pg: e.pgId ? data.pgs.find(p => p.id === e.pgId) : null
    }));

    if (q) {
      list = list.filter(r =>
        r.expense.title.toLowerCase().includes(q) ||
        r.expense.category.toLowerCase().includes(q) ||
        (r.expense.notes && r.expense.notes.toLowerCase().includes(q)) ||
        (r.pg && r.pg.name.toLowerCase().includes(q))
      );
    }
    if (cat !== 'all') {
      list = list.filter(r => r.expense.category === cat);
    }
    if (pgVal === 'general') {
      list = list.filter(r => !r.expense.pgId);
    } else if (pgVal !== 'all') {
      list = list.filter(r => r.expense.pgId === pgVal);
    }

    list.sort((a, b) => b.expense.date.localeCompare(a.expense.date));
    return list;
  }

  function renderKPIs(rows) {
    const totalAmount = rows.reduce((s, r) => s + Number(r.expense.amount || 0), 0);
    const now = new Date();
    const monthAmount = rows
      .filter(r => (now - new Date(r.expense.date + 'T00:00:00')) / 86400000 <= 30)
      .reduce((s, r) => s + Number(r.expense.amount || 0), 0);

    const byCategory = {};
    rows.forEach(r => {
      const c = r.expense.category || 'Other';
      byCategory[c] = (byCategory[c] || 0) + Number(r.expense.amount || 0);
    });

    let topCat = '—';
    let topVal = 0;
    Object.entries(byCategory).forEach(([cat, val]) => {
      if (val > topVal) {
        topVal = val;
        topCat = cat;
      }
    });

    LD.UI.animateCounter(document.getElementById('exp-stat-total'), totalAmount, true, 460);
    LD.UI.animateCounter(document.getElementById('exp-stat-month'), monthAmount, true, 460);
    LD.UI.animateCounter(document.getElementById('exp-stat-count'), rows.length, false, 460);

    const topCatEl = document.getElementById('exp-stat-top-cat');
    if (topCatEl) topCatEl.textContent = topCat;

    return { byCategory, totalAmount };
  }

  function renderCategoryBreakdown(byCategory, totalAmount) {
    const canvas = document.getElementById('expenseCategoryChart');
    const barsEl = document.getElementById('expense-category-bars');
    if (!canvas || typeof Chart === 'undefined') return;
    if (categoryChartInstance) categoryChartInstance.destroy();

    const entries = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    if (!entries.length) {
      if (barsEl) {
        barsEl.innerHTML = `<div class="fs-sm text-muted" style="text-align:center;padding:1rem;">No expenses in this selection.</div>`;
      }
      return;
    }

    categoryChartInstance = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: entries.map(([cat]) => cat),
        datasets: [{
          data: entries.map(([, val]) => val),
          backgroundColor: entries.map(([cat]) => CATEGORY_COLORS[cat] || '#85869A'),
          borderWidth: 0,
          hoverOffset: 7
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#1F223D' : '#20213A',
            padding: 10,
            cornerRadius: 10,
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${LD.UI.formatCurrency(ctx.parsed)}`
            }
          }
        }
      }
    });

    if (barsEl) {
      const denom = totalAmount || 1;
      barsEl.innerHTML = entries.map(([cat, val]) => {
        const pct = Math.round((val / denom) * 100);
        const color = CATEGORY_COLORS[cat] || '#85869A';
        return `
          <div>
            <div class="flex items-center justify-between fs-xs mb-1">
              <span class="flex items-center gap-1 fw-600">
                <span style="width:9px;height:9px;border-radius:3px;background:${color};display:inline-block;"></span>
                ${LD.UI.escapeHTML(cat)}
              </span>
              <span class="num fw-700">${LD.UI.formatCurrency(val)} <span class="text-muted fw-500">(${pct}%)</span></span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%;background:${color};"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function renderPage() {
    const rows = getFilteredExpenses();
    const { byCategory, totalAmount } = renderKPIs(rows);
    renderCategoryBreakdown(byCategory, totalAmount);

    const tbody = document.getElementById('expenses-tbody');
    const pagEl = document.getElementById('expenses-pagination');
    if (!tbody) return;

    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const slice = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    if (!slice.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6">
            <div class="empty-state">
              <div class="empty-state-icon"><i data-lucide="receipt"></i></div>
              <h4>No expenses recorded</h4>
              <p>Log detergent, electricity, water, transport, or maintenance costs to track true net profitability.</p>
            </div>
          </td>
        </tr>
      `;
      LD.UI.renderPagination(pagEl, 0, 1, PAGE_SIZE, () => {});
      LD.UI.refreshIcons();
      return;
    }

    tbody.innerHTML = slice.map(({ expense, pg }) => `
      <tr>
        <td class="fs-xs fw-600">${LD.UI.formatDate(expense.date)}</td>
        <td>
          <div class="fw-600 fs-sm">${LD.UI.escapeHTML(expense.title)}</div>
          ${expense.notes ? `<div class="fs-xs text-muted truncate" style="max-width:240px;">${LD.UI.escapeHTML(expense.notes)}</div>` : ''}
        </td>
        <td>${LD.UI.statusBadge(expense.category)}</td>
        <td class="fs-xs text-secondary">${pg ? LD.UI.escapeHTML(pg.name) : '<span class="text-muted">General / Shop</span>'}</td>
        <td class="table-num fw-700 text-coral">${LD.UI.formatCurrency(expense.amount)}</td>
        <td>
          <div class="flex items-center justify-end gap-1">
            <button type="button" class="btn btn-secondary btn-icon" data-edit-exp="${expense.id}" title="Edit Expense">
              <i data-lucide="pencil" style="width:15px;height:15px;"></i>
            </button>
            <button type="button" class="btn btn-danger btn-icon" data-delete-exp="${expense.id}" title="Delete Expense">
              <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-edit-exp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const exp = LD.Storage.getExpenses().find(e => e.id === btn.dataset.editExp);
        if (exp) openExpenseModal(exp);
      });
    });

    tbody.querySelectorAll('[data-delete-exp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const exp = LD.Storage.getExpenses().find(e => e.id === btn.dataset.deleteExp);
        if (!exp) return;
        LD.UI.confirmDialog({
          title: 'Delete Expense',
          message: `Remove "${exp.title}" (${LD.UI.formatCurrency(exp.amount)}) from expense history?`,
          confirmText: 'Delete Expense',
          danger: true,
          onConfirm: () => {
            LD.Storage.deleteExpense(exp.id);
            LD.UI.showToast('Expense Deleted', `"${exp.title}" was removed.`);
            renderPage();
          }
        });
      });
    });

    LD.UI.renderPagination(pagEl, rows.length, currentPage, PAGE_SIZE, (nextPage) => {
      currentPage = nextPage;
      renderPage();
    });
    LD.UI.refreshIcons();
  }

  function openExpenseModal(existing = null) {
    const pgs = LD.Storage.getPGs();
    const isEdit = Boolean(existing);

    const modal = LD.UI.openModal({
      title: isEdit ? 'Edit Operational Expense' : 'Add Operational Expense',
      bodyHTML: `
        <form id="expense-modal-form" class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="ef-title">Expense Title <span class="req">*</span></label>
            <input type="text" id="ef-title" class="form-control" placeholder="e.g. Liquid Detergent 20L Can" value="${LD.UI.escapeHTML(existing?.title || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="ef-category">Category <span class="req">*</span></label>
            <select id="ef-category" class="form-select" required>
              ${CATEGORIES.map(c => `<option value="${c}" ${existing?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="ef-amount">Amount (₹) <span class="req">*</span></label>
            <input type="number" id="ef-amount" class="form-control" min="1" step="1" placeholder="e.g. 1200" value="${existing ? existing.amount : ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="ef-date">Date <span class="req">*</span></label>
            <input type="date" id="ef-date" class="form-control" value="${LD.UI.escapeHTML(existing?.date || LD.UI.todayISO())}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="ef-pg">Associated PG (Optional)</label>
            <select id="ef-pg" class="form-select">
              <option value="">General / Shop-Wide</option>
              ${pgs.map(p => `<option value="${p.id}" ${existing?.pgId === p.id ? 'selected' : ''}>${LD.UI.escapeHTML(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label" for="ef-notes">Notes / Bill Reference</label>
            <textarea id="ef-notes" class="form-textarea" placeholder="Vendor name, invoice number, or details...">${LD.UI.escapeHTML(existing?.notes || '')}</textarea>
          </div>
        </form>
      `,
      footerHTML: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="expense-modal-form" class="btn btn-primary">${isEdit ? 'Update Expense' : 'Save Expense'}</button>
      `
    });

    modal.querySelector('#expense-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = modal.querySelector('#ef-title').value.trim();
      const category = modal.querySelector('#ef-category').value;
      const amount = Number(modal.querySelector('#ef-amount').value);
      const date = modal.querySelector('#ef-date').value || LD.UI.todayISO();
      const pgId = modal.querySelector('#ef-pg').value;
      const notes = modal.querySelector('#ef-notes').value.trim();

      if (!title || amount <= 0) {
        LD.UI.showToast('Invalid Expense', 'Enter a valid expense title and amount.', 'error');
        return;
      }

      LD.Storage.saveExpense({
        id: existing ? existing.id : undefined,
        title,
        category,
        amount,
        date,
        pgId,
        notes
      });

      LD.UI.closeModal();
      LD.UI.showToast(isEdit ? 'Expense Updated' : 'Expense Recorded', `${title} — ${LD.UI.formatCurrency(amount)}.`);
      renderPage();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    populatePGFilter();
    renderPage();

    ['exp-search', 'exp-cat-filter', 'exp-pg-filter'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener(id === 'exp-search' ? 'input' : 'change', () => {
          currentPage = 1;
          renderPage();
        });
      }
    });

    const addBtn = document.getElementById('btn-add-expense');
    if (addBtn) addBtn.addEventListener('click', () => openExpenseModal(null));

    window.addEventListener('laundrydesk:theme-changed', renderPage);
  });
})(window.LaundryDesk);