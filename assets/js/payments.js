/**
 * LaundryDesk Payment Management Controller
 * Supports full payments, partial payments, multiple settlements,
 * strict overpayment prevention, and live outstanding tracking.
 */
(function (LD) {
  let currentPage = 1;
  const PAGE_SIZE = 8;

  function populatePGFilter() {
    const select = document.getElementById('pay-pg-filter');
    if (!select) return;
    const pgs = LD.Storage.getPGs();
    const prev = select.value || 'all';
    select.innerHTML = '<option value="all">All PGs</option>' +
      pgs.map(p => `<option value="${p.id}">${LD.UI.escapeHTML(p.name)}</option>`).join('');
    select.value = prev;
  }

  function renderKPIs(data) {
    const totalCollected = data.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const totalBilled = data.orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const totalOutstanding = Math.max(0, totalBilled - totalCollected);

    const now = new Date();
    const last30Collected = data.payments
      .filter(p => (now - new Date(p.date + 'T00:00:00')) / 86400000 <= 30)
      .reduce((s, p) => s + Number(p.amount || 0), 0);

    const digitalTotal = data.payments
      .filter(p => p.method === 'UPI' || p.method === 'Bank Transfer')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const digitalPct = totalCollected > 0 ? Math.round((digitalTotal / totalCollected) * 100) : 0;

    LD.UI.animateCounter(document.getElementById('pay-stat-collected'), totalCollected, true, 480);
    LD.UI.animateCounter(document.getElementById('pay-stat-month'), last30Collected, true, 480);
    LD.UI.animateCounter(document.getElementById('pay-stat-outstanding'), totalOutstanding, true, 480);

    const upiEl = document.getElementById('pay-stat-upi');
    if (upiEl) upiEl.textContent = `${digitalPct}%`;
  }

  function renderDuesList(data) {
    const duesEl = document.getElementById('pay-dues-list');
    if (!duesEl) return;

    const pgFilter = document.getElementById('pay-pg-filter')?.value || 'all';
    const dues = data.customers
      .filter(c => pgFilter === 'all' || c.pgId === pgFilter)
      .map(c => ({
        customer: c,
        pg: data.pgs.find(p => p.id === c.pgId),
        fin: LD.Storage.getCustomerFinancials(c.id, data)
      }))
      .filter(row => row.fin.outstanding > 0)
      .sort((a, b) => b.fin.outstanding - a.fin.outstanding);

    if (!dues.length) {
      duesEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="check-circle-2"></i></div>
          <h4>No Pending Dues</h4>
          <p>Every resident in this view has a zero outstanding balance.</p>
        </div>
      `;
      return;
    }

    duesEl.innerHTML = dues.map(({ customer, pg, fin }) => `
      <div class="activity-item">
        <div style="min-width:0;">
          <div class="fw-600 fs-sm truncate">${LD.UI.escapeHTML(customer.name)}</div>
          <div class="fs-xs text-muted truncate">Room ${LD.UI.escapeHTML(customer.room)} &bull; ${LD.UI.escapeHTML(pg ? pg.name : '')}</div>
          <div class="fs-xs text-muted">Billed ${LD.UI.formatCurrency(fin.totalBilled)} &bull; Paid ${LD.UI.formatCurrency(fin.totalPaid)}</div>
        </div>
        <div class="flex flex-col items-end gap-1" style="flex-shrink:0;align-items:flex-end;">
          <span class="num fw-700 fs-sm text-coral">${LD.UI.formatCurrency(fin.outstanding)}</span>
          <button type="button" class="btn btn-teal btn-sm" data-quick-collect="${customer.id}">Collect</button>
        </div>
      </div>
    `).join('');

    duesEl.querySelectorAll('[data-quick-collect]').forEach(btn => {
      btn.addEventListener('click', () => openRecordPaymentModal(btn.dataset.quickCollect));
    });
  }

  function renderPage() {
    const data = LD.Storage.getAll();
    renderKPIs(data);
    renderDuesList(data);

    const q = (document.getElementById('pay-search')?.value || '').trim().toLowerCase();
    const pgId = document.getElementById('pay-pg-filter')?.value || 'all';
    const method = document.getElementById('pay-method-filter')?.value || 'all';

    let rows = data.payments.map(p => {
      const customer = data.customers.find(c => c.id === p.customerId);
      const pg = data.pgs.find(x => x.id === p.pgId);
      return { payment: p, customer, pg };
    });

    if (q) {
      rows = rows.filter(r =>
        (r.customer && r.customer.name.toLowerCase().includes(q)) ||
        (r.payment.reference && r.payment.reference.toLowerCase().includes(q)) ||
        (r.payment.notes && r.payment.notes.toLowerCase().includes(q)) ||
        (r.pg && r.pg.name.toLowerCase().includes(q))
      );
    }
    if (pgId !== 'all') rows = rows.filter(r => r.payment.pgId === pgId);
    if (method !== 'all') rows = rows.filter(r => r.payment.method === method);

    rows.sort((a, b) => b.payment.date.localeCompare(a.payment.date));

    const tbody = document.getElementById('payments-tbody');
    const pagEl = document.getElementById('payments-pagination');
    if (!tbody) return;

    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const slice = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    if (!slice.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6">
            <div class="empty-state">
              <div class="empty-state-icon"><i data-lucide="indian-rupee"></i></div>
              <h4>No payment transactions found</h4>
              <p>Try clearing filters or record a new customer payment.</p>
            </div>
          </td>
        </tr>
      `;
      LD.UI.renderPagination(pagEl, 0, 1, PAGE_SIZE, () => {});
      LD.UI.refreshIcons();
      return;
    }

    tbody.innerHTML = slice.map(({ payment, customer, pg }) => `
      <tr>
        <td class="fs-xs fw-600">${LD.UI.formatDate(payment.date)}</td>
        <td>
          <div class="fw-600 fs-sm">${LD.UI.escapeHTML(customer ? customer.name : 'Unknown')}</div>
          <div class="fs-xs text-muted">${LD.UI.escapeHTML(pg ? pg.name : '')}${customer ? ' &bull; Room ' + LD.UI.escapeHTML(customer.room) : ''}</div>
        </td>
        <td>${LD.UI.statusBadge(payment.method)}</td>
        <td>
          <div class="fs-xs fw-600">${LD.UI.escapeHTML(payment.reference || '—')}</div>
          ${payment.notes ? `<div class="fs-xs text-muted">${LD.UI.escapeHTML(payment.notes)}</div>` : ''}
        </td>
        <td class="table-num fw-700 text-teal">+${LD.UI.formatCurrency(payment.amount)}</td>
        <td style="text-align:right;">
          <button type="button" class="btn btn-danger btn-icon" data-delete-payment="${payment.id}" title="Delete Payment Record">
            <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
          </button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-delete-payment]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.deletePayment;
        LD.UI.confirmDialog({
          title: 'Reverse Payment Entry',
          message: 'Delete this payment transaction? The customer outstanding balance will be recalculated immediately.',
          confirmText: 'Delete Payment',
          danger: true,
          onConfirm: () => {
            LD.Storage.deletePayment(pid);
            LD.UI.showToast('Payment Deleted', 'Transaction removed and balance updated.');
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

  function openRecordPaymentModal(preselectCustomerId = '') {
    const data = LD.Storage.getAll();
    if (!data.pgs.length || !data.customers.length) {
      LD.UI.showToast('Setup Incomplete', 'Add PGs and customers before recording a payment.', 'error');
      return;
    }

    const preCust = preselectCustomerId ? data.customers.find(c => c.id === preselectCustomerId) : null;
    const initialPgId = preCust ? preCust.pgId : data.pgs[0].id;

    const modal = LD.UI.openModal({
      title: 'Record Customer Payment',
      bodyHTML: `
        <form id="payment-modal-form" class="form-grid">
          <div class="form-group">
            <label class="form-label" for="pm-pg">Select PG <span class="req">*</span></label>
            <select id="pm-pg" class="form-select" required>
              ${data.pgs.map(p => `<option value="${p.id}" ${p.id === initialPgId ? 'selected' : ''}>${LD.UI.escapeHTML(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="pm-customer">Select Customer <span class="req">*</span></label>
            <select id="pm-customer" class="form-select" required></select>
          </div>

          <div class="form-group full">
            <div class="summary-box" id="pm-balance-box">
              <div class="grid-3">
                <div>
                  <div class="fs-xs text-muted">Total Bill</div>
                  <div class="num fw-700" id="pm-total-billed">₹0</div>
                </div>
                <div>
                  <div class="fs-xs text-muted">Already Paid</div>
                  <div class="num fw-700 text-teal" id="pm-total-paid">₹0</div>
                </div>
                <div>
                  <div class="fs-xs text-muted">Remaining Balance</div>
                  <div class="num fw-700 text-coral" id="pm-remaining">₹0</div>
                </div>
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="pm-amount">Payment Amount (₹) <span class="req">*</span></label>
            <div class="flex gap-1">
              <input type="number" id="pm-amount" class="form-control" min="1" step="1" placeholder="Enter amount" required />
              <button type="button" class="btn btn-soft btn-sm" id="pm-fill-full">Full</button>
            </div>
            <span class="form-hint" id="pm-after-hint">Supports full or partial payment. Overpayment is blocked.</span>
          </div>

          <div class="form-group">
            <label class="form-label" for="pm-method">Payment Method <span class="req">*</span></label>
            <select id="pm-method" class="form-select" required>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="pm-date">Payment Date <span class="req">*</span></label>
            <input type="date" id="pm-date" class="form-control" value="${LD.UI.todayISO()}" required />
          </div>

          <div class="form-group">
            <label class="form-label" for="pm-ref">Reference ID / Receipt No.</label>
            <input type="text" id="pm-ref" class="form-control" placeholder="e.g. UPI-441092" />
          </div>

          <div class="form-group full">
            <label class="form-label" for="pm-notes">Notes</label>
            <textarea id="pm-notes" class="form-textarea" style="min-height:66px;" placeholder="Optional note (e.g. partial settlement for October)"></textarea>
          </div>
        </form>
      `,
      footerHTML: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="payment-modal-form" class="btn btn-teal" id="pm-save-btn">
          <i data-lucide="check-circle-2"></i> Save Payment
        </button>
      `
    });

    const pgSel = modal.querySelector('#pm-pg');
    const custSel = modal.querySelector('#pm-customer');
    const amtInput = modal.querySelector('#pm-amount');
    const fillFullBtn = modal.querySelector('#pm-fill-full');
    const afterHint = modal.querySelector('#pm-after-hint');
    const saveBtn = modal.querySelector('#pm-save-btn');
    let currentOutstanding = 0;

    function updateBalancePreview() {
      const cid = custSel.value;
      if (!cid) {
        currentOutstanding = 0;
        modal.querySelector('#pm-total-billed').textContent = LD.UI.formatCurrency(0);
        modal.querySelector('#pm-total-paid').textContent = LD.UI.formatCurrency(0);
        modal.querySelector('#pm-remaining').textContent = LD.UI.formatCurrency(0);
        amtInput.value = '';
        amtInput.max = 0;
        saveBtn.disabled = true;
        return;
      }

      const fin = LD.Storage.getCustomerFinancials(cid);
      currentOutstanding = fin.outstanding;
      modal.querySelector('#pm-total-billed').textContent = LD.UI.formatCurrency(fin.totalBilled);
      modal.querySelector('#pm-total-paid').textContent = LD.UI.formatCurrency(fin.totalPaid);
      modal.querySelector('#pm-remaining').textContent = LD.UI.formatCurrency(fin.outstanding);

      amtInput.max = fin.outstanding;
      if (fin.outstanding <= 0) {
        amtInput.value = '';
        amtInput.disabled = true;
        saveBtn.disabled = true;
        afterHint.textContent = 'This customer has no pending dues to collect.';
      } else {
        amtInput.disabled = false;
        saveBtn.disabled = false;
        if (!amtInput.value || Number(amtInput.value) > fin.outstanding) {
          amtInput.value = fin.outstanding;
        }
        updateAfterHint();
      }
    }

    function updateAfterHint() {
      const val = Number(amtInput.value || 0);
      if (val > currentOutstanding) {
        afterHint.textContent = `Cannot exceed remaining balance of ${LD.UI.formatCurrency(currentOutstanding)}.`;
        afterHint.style.color = 'var(--coral-dark)';
      } else if (val > 0) {
        const remAfter = currentOutstanding - val;
        afterHint.textContent = remAfter === 0
          ? 'This will settle the customer balance in full.'
          : `Partial payment — remaining balance after payment: ${LD.UI.formatCurrency(remAfter)}.`;
        afterHint.style.color = 'var(--teal-dark)';
      } else {
        afterHint.textContent = 'Enter an amount between ₹1 and the remaining balance.';
        afterHint.style.color = 'var(--text-muted)';
      }
    }

    function loadCustomersForPG(pgId, preferCustId = '') {
      const list = LD.Storage.getCustomers().filter(c => c.pgId === pgId);
      if (!list.length) {
        custSel.innerHTML = `<option value="">No customers in this PG</option>`;
      } else {
        custSel.innerHTML = list.map(c => {
          const f = LD.Storage.getCustomerFinancials(c.id);
          return `<option value="${c.id}" ${c.id === preferCustId ? 'selected' : ''}>${LD.UI.escapeHTML(c.name)} (Room ${LD.UI.escapeHTML(c.room)}) — Due ${LD.UI.formatCurrency(f.outstanding)}</option>`;
        }).join('');
      }
      amtInput.value = '';
      updateBalancePreview();
    }

    loadCustomersForPG(initialPgId, preselectCustomerId);

    pgSel.addEventListener('change', () => loadCustomersForPG(pgSel.value));
    custSel.addEventListener('change', () => {
      amtInput.value = '';
      updateBalancePreview();
    });
    amtInput.addEventListener('input', updateAfterHint);
    fillFullBtn.addEventListener('click', () => {
      if (currentOutstanding > 0) {
        amtInput.value = currentOutstanding;
        updateAfterHint();
      }
    });

    modal.querySelector('#payment-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const customerId = custSel.value;
      const pgId = pgSel.value;
      const amount = Number(amtInput.value);

      if (!customerId) {
        LD.UI.showToast('Customer Required', 'Select a customer to record payment.', 'error');
        return;
      }
      if (amount <= 0 || amount > currentOutstanding) {
        LD.UI.showToast('Invalid Amount', `Amount must be between ₹1 and ${LD.UI.formatCurrency(currentOutstanding)}.`, 'error');
        return;
      }

      try {
        LD.Storage.addPayment({
          pgId,
          customerId,
          amount,
          method: modal.querySelector('#pm-method').value,
          date: modal.querySelector('#pm-date').value || LD.UI.todayISO(),
          reference: modal.querySelector('#pm-ref').value.trim(),
          notes: modal.querySelector('#pm-notes').value.trim()
        });
        LD.UI.closeModal();
        LD.UI.showToast('Payment Recorded', `${LD.UI.formatCurrency(amount)} received and credited to account.`);
        renderPage();
      } catch (err) {
        LD.UI.showToast('Payment Blocked', err.message, 'error');
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    populatePGFilter();
    renderPage();

    ['pay-search', 'pay-pg-filter', 'pay-method-filter'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener(id === 'pay-search' ? 'input' : 'change', () => {
          currentPage = 1;
          renderPage();
        });
      }
    });

    const addBtn = document.getElementById('btn-record-payment');
    if (addBtn) addBtn.addEventListener('click', () => openRecordPaymentModal());

    const params = new URLSearchParams(window.location.search);
    if (params.get('action') === 'new') {
      openRecordPaymentModal(params.get('customerId') || '');
    }
  });
})(window.LaundryDesk);