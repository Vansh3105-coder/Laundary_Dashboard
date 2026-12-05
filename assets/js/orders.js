/**
 * LaundryDesk Laundry Order Management Controller
 * Handles order pipeline, filters, live-priced multi-step order creation,
 * status transitions, order detail inspection, and historical price snapshots.
 */
(function (LD) {
  let currentPage = 1;
  const PAGE_SIZE = 8;

  function populatePGFilter() {
    const select = document.getElementById('order-pg-filter');
    if (!select) return;
    const pgs = LD.Storage.getPGs();
    const prev = select.value || 'all';
    select.innerHTML = '<option value="all">All PGs</option>' +
      pgs.map(p => `<option value="${p.id}">${LD.UI.escapeHTML(p.name)}</option>`).join('');
    select.value = prev;
  }

  function renderPipeline(orders) {
    const counts = { Received: 0, Washing: 0, Ready: 0, Delivered: 0 };
    orders.forEach(o => {
      if (counts[o.status] !== undefined) counts[o.status]++;
    });

    LD.UI.animateCounter(document.getElementById('pipeline-received'), counts.Received, false, 400);
    LD.UI.animateCounter(document.getElementById('pipeline-washing'), counts.Washing, false, 400);
    LD.UI.animateCounter(document.getElementById('pipeline-ready'), counts.Ready, false, 400);
    LD.UI.animateCounter(document.getElementById('pipeline-delivered'), counts.Delivered, false, 400);

    const activeStatus = document.getElementById('order-status-filter')?.value || 'all';
    document.querySelectorAll('.pipeline-card[data-pipeline-status]').forEach(card => {
      card.classList.toggle('active', card.dataset.pipelineStatus === activeStatus);
    });
  }

  function getFilteredOrders() {
    const data = LD.Storage.getAll();
    const payMap = LD.Storage.getOrderPaymentMap(data);
    const q = (document.getElementById('order-search')?.value || '').trim().toLowerCase();
    const pgId = document.getElementById('order-pg-filter')?.value || 'all';
    const status = document.getElementById('order-status-filter')?.value || 'all';
    const payStatus = document.getElementById('order-payment-filter')?.value || 'all';

    // Pipeline reflects PG filter so operator sees PG-specific workload
    const pgScopedOrders = pgId === 'all' ? data.orders : data.orders.filter(o => o.pgId === pgId);
    renderPipeline(pgScopedOrders);

    let rows = data.orders.map(o => {
      const customer = data.customers.find(c => c.id === o.customerId);
      const pg = data.pgs.find(p => p.id === o.pgId);
      const payment = payMap[o.id] || { paidAmount: 0, status: 'Unpaid' };
      return { order: o, customer, pg, payment };
    });

    if (q) {
      rows = rows.filter(r =>
        r.order.id.toLowerCase().includes(q) ||
        (r.customer && r.customer.name.toLowerCase().includes(q)) ||
        (r.customer && r.customer.room.toLowerCase().includes(q)) ||
        (r.pg && r.pg.name.toLowerCase().includes(q))
      );
    }
    if (pgId !== 'all') rows = rows.filter(r => r.order.pgId === pgId);
    if (status !== 'all') rows = rows.filter(r => r.order.status === status);
    if (payStatus !== 'all') rows = rows.filter(r => r.payment.status === payStatus);

    rows.sort((a, b) => b.order.dateReceived.localeCompare(a.order.dateReceived) || b.order.id.localeCompare(a.order.id));
    return rows;
  }

  function renderTable() {
    const rows = getFilteredOrders();
    const tbody = document.getElementById('orders-tbody');
    const pagEl = document.getElementById('orders-pagination');
    if (!tbody) return;

    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const slice = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    if (!slice.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8">
            <div class="empty-state">
              <div class="empty-state-icon"><i data-lucide="shirt"></i></div>
              <h4>No laundry orders found</h4>
              <p>Clear your filters or create a new laundry order to start tracking washes and deliveries.</p>
            </div>
          </td>
        </tr>
      `;
      LD.UI.renderPagination(pagEl, 0, 1, PAGE_SIZE, () => {});
      LD.UI.refreshIcons();
      return;
    }

    tbody.innerHTML = slice.map(({ order, customer, pg, payment }) => {
      const itemSummary = order.items.slice(0, 2).map(it => `${it.name} × ${it.qty}`).join(', ');
      const extraCount = order.items.length > 2 ? ` +${order.items.length - 2} more` : '';
      return `
        <tr>
          <td>
            <button type="button" class="fw-700 text-indigo" data-view-order="${order.id}">
              ${LD.UI.escapeHTML(order.id)}
            </button>
          </td>
          <td>
            <div class="fw-600 fs-sm">${LD.UI.escapeHTML(customer ? customer.name : 'Unknown Customer')}</div>
            <div class="fs-xs text-muted">${LD.UI.escapeHTML(pg ? pg.name : '')}${customer ? ' &bull; Room ' + LD.UI.escapeHTML(customer.room) : ''}</div>
          </td>
          <td>
            <div class="fs-xs fw-600">In: ${LD.UI.formatDate(order.dateReceived)}</div>
            <div class="fs-xs text-muted">Due: ${LD.UI.formatDate(order.expectedDelivery)}</div>
          </td>
          <td>
            <div class="fw-600 fs-sm">${order.totalItems} pcs</div>
            <div class="fs-xs text-muted truncate" style="max-width:190px;">${LD.UI.escapeHTML(itemSummary + extraCount)}</div>
          </td>
          <td class="table-num fw-700">${LD.UI.formatCurrency(order.totalAmount)}</td>
          <td>${LD.UI.statusBadge(payment.status)}</td>
          <td>
            <select class="status-inline-select" data-status-select="${order.id}" aria-label="Change status for ${order.id}">
              ${['Received', 'Washing', 'Ready', 'Delivered'].map(st =>
                `<option value="${st}" ${order.status === st ? 'selected' : ''}>${st}</option>`
              ).join('')}
            </select>
          </td>
          <td>
            <div class="flex items-center justify-end gap-1">
              <button type="button" class="btn btn-soft btn-icon" data-view-order="${order.id}" title="Order Details">
                <i data-lucide="eye" style="width:15px;height:15px;"></i>
              </button>
              <button type="button" class="btn btn-danger btn-icon" data-delete-order="${order.id}" title="Delete Order">
                <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-status-select]').forEach(sel => {
      sel.addEventListener('change', () => {
        const oid = sel.dataset.statusSelect;
        const nextStatus = sel.value;
        LD.Storage.updateOrderStatus(oid, nextStatus);
        LD.UI.showToast('Laundry Status Updated', `${oid} is now marked as ${nextStatus}.`);
        if (LD.Navigation) LD.Navigation.renderShell();
        renderTable();
      });
    });

    tbody.querySelectorAll('[data-view-order]').forEach(btn => {
      btn.addEventListener('click', () => openOrderDetail(btn.dataset.viewOrder));
    });

    tbody.querySelectorAll('[data-delete-order]').forEach(btn => {
      btn.addEventListener('click', () => {
        const oid = btn.dataset.deleteOrder;
        LD.UI.confirmDialog({
          title: 'Delete Laundry Order',
          message: `Are you sure you want to permanently delete order ${oid}? Customer balance calculations will update automatically.`,
          confirmText: 'Delete Order',
          danger: true,
          onConfirm: () => {
            LD.Storage.deleteOrder(oid);
            LD.UI.showToast('Order Deleted', `${oid} was removed.`);
            if (LD.Navigation) LD.Navigation.renderShell();
            renderTable();
          }
        });
      });
    });

    LD.UI.renderPagination(pagEl, rows.length, currentPage, PAGE_SIZE, (nextPage) => {
      currentPage = nextPage;
      renderTable();
    });
    LD.UI.refreshIcons();
  }

  function openOrderDetail(orderId) {
    const data = LD.Storage.getAll();
    const order = data.orders.find(o => o.id === orderId);
    if (!order) return;
    const customer = data.customers.find(c => c.id === order.customerId);
    const pg = data.pgs.find(p => p.id === order.pgId);
    const payMap = LD.Storage.getOrderPaymentMap(data);
    const payment = payMap[order.id] || { paidAmount: 0, status: 'Unpaid' };

    LD.UI.openModal({
      title: `Order Details — ${LD.UI.escapeHTML(order.id)}`,
      size: 'modal-lg',
      bodyHTML: `
        <div class="summary-box mb-3">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div class="fs-xs text-muted fw-600">CUSTOMER &amp; ACCOMMODATION</div>
              <h3 style="font-size:1.15rem;margin-top:0.15rem;">${LD.UI.escapeHTML(customer ? customer.name : 'Unknown')}</h3>
              <div class="fs-sm text-secondary">${LD.UI.escapeHTML(pg ? pg.name : '')}${customer ? ` &bull; Room ${LD.UI.escapeHTML(customer.room)} &bull; ${LD.UI.escapeHTML(customer.phone)}` : ''}</div>
            </div>
            <div class="flex items-center gap-2">
              ${LD.UI.statusBadge(order.status)}
              ${LD.UI.statusBadge(payment.status)}
            </div>
          </div>
          <div class="grid-3 mt-2" style="padding-top:0.75rem;border-top:1px solid var(--border-color);">
            <div>
              <div class="fs-xs text-muted">Date Received</div>
              <div class="fw-600 fs-sm">${LD.UI.formatDate(order.dateReceived)}</div>
            </div>
            <div>
              <div class="fs-xs text-muted">Expected Delivery</div>
              <div class="fw-600 fs-sm">${LD.UI.formatDate(order.expectedDelivery)}</div>
            </div>
            <div>
              <div class="fs-xs text-muted">Garment Count</div>
              <div class="fw-600 fs-sm">${order.totalItems} pieces</div>
            </div>
          </div>
        </div>

        <h4 class="fs-md mb-1">Clothing Breakdown (Historical Rates Locked)</h4>
        <div class="table-wrap mb-3" style="border:1px solid var(--border-color);">
          <table class="data-table">
            <thead>
              <tr>
                <th>Clothing Item</th>
                <th>Quantity</th>
                <th>Rate Charged</th>
                <th style="text-align:right;">Line Total</th>
              </tr>
            </thead>
            <tbody>
              ${order.items.map(it => `
                <tr>
                  <td class="fw-600">${LD.UI.escapeHTML(it.name)}</td>
                  <td class="table-num">${it.qty}</td>
                  <td class="table-num">${LD.UI.formatCurrency(it.unitPrice)} / pc</td>
                  <td class="table-num fw-700" style="text-align:right;">${LD.UI.formatCurrency(it.total)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="flex items-center justify-between flex-wrap gap-2" style="padding:0.9rem 1rem;background:var(--bg-subtle);border-radius:var(--radius-sm);">
          <div>
            <div class="fs-xs text-muted">Order Notes</div>
            <div class="fs-sm">${LD.UI.escapeHTML(order.notes || 'No special instructions')}</div>
          </div>
          <div style="text-align:right;">
            <div class="fs-xs text-muted">Order Grand Total</div>
            <div class="num fw-700 text-indigo" style="font-size:1.4rem;">${LD.UI.formatCurrency(order.totalAmount)}</div>
          </div>
        </div>
      `,
      footerHTML: `
        ${customer && payment.status !== 'Paid' ? `
          <a href="payments.html?action=new&customerId=${encodeURIComponent(customer.id)}" class="btn btn-teal btn-sm">
            <i data-lucide="indian-rupee"></i> Record Payment
          </a>
        ` : ''}
        <button type="button" class="btn btn-secondary" data-close-modal>Close</button>
      `
    });
  }

  /**
   * Guided Multi-Section Order Creation Modal:
   * Step 1: Select PG -> Step 2: Select PG Customer -> Step 3: Pick active clothing items
   * with PG-specific pricing & live total -> Step 4: Delivery date, notes & save.
   */
  function openCreateOrderModal(preselect = {}) {
    const data = LD.Storage.getAll();
    const activePGs = data.pgs.filter(p => p.status === 'active');
    const pgsToUse = activePGs.length ? activePGs : data.pgs;

    if (!pgsToUse.length) {
      LD.UI.showToast('No PG Configured', 'Please create a PG accommodation before creating an order.', 'error');
      return;
    }

    const initialPgId = preselect.pgId && pgsToUse.some(p => p.id === preselect.pgId)
      ? preselect.pgId
      : pgsToUse[0].id;

    let itemQuantities = {};

    const modal = LD.UI.openModal({
      title: 'Create New Laundry Order',
      size: 'modal-lg',
      bodyHTML: `
        <div class="stepper" id="order-stepper">
          <div class="step-chip active" data-step="1"><span>1. Select PG</span></div>
          <div class="step-chip" data-step="2"><span>2. Select Customer</span></div>
          <div class="step-chip" data-step="3"><span>3. Add Clothes</span></div>
          <div class="step-chip" data-step="4"><span>4. Review &amp; Save</span></div>
        </div>

        <form id="create-order-form" class="flex-col gap-3">
          <!-- Steps 1 & 2: PG & Customer -->
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="co-pg">Step 1: Select PG <span class="req">*</span></label>
              <select id="co-pg" class="form-select" required>
                ${pgsToUse.map(p => `<option value="${p.id}" ${p.id === initialPgId ? 'selected' : ''}>${LD.UI.escapeHTML(p.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="co-customer">Step 2: Select Customer <span class="req">*</span></label>
              <select id="co-customer" class="form-select" required></select>
            </div>
          </div>

          <!-- Step 3: PG-Specific Clothing Items -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="form-label" style="margin:0;">Step 3: Clothing Items &amp; Quantities <span class="req">*</span></label>
              <span class="fs-xs text-indigo fw-600" id="co-rate-label">Using PG rate card</span>
            </div>
            <div id="co-items-container" class="grid-2" style="gap:0.65rem;"></div>
          </div>

          <!-- Live Billing Summary -->
          <div class="summary-box" id="co-live-summary">
            <div class="flex items-center justify-between mb-1">
              <span class="fw-700 fs-sm">Live Billing Summary</span>
              <span class="badge badge-indigo" id="co-total-pcs">0 pieces</span>
            </div>
            <div id="co-summary-lines" class="flex-col gap-1 fs-sm text-secondary mb-2">
              <span class="text-muted fs-xs">Adjust item quantities above to calculate the bill automatically.</span>
            </div>
            <div class="flex items-center justify-between" style="padding-top:0.65rem;border-top:1px solid var(--border-color);">
              <span class="fw-700">Total Bill Amount</span>
              <span class="num fw-700 text-indigo" style="font-size:1.35rem;" id="co-grand-total">₹0</span>
            </div>
          </div>

          <!-- Step 4: Dates, Status & Notes -->
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="co-received">Date Received</label>
              <input type="date" id="co-received" class="form-control" value="${LD.UI.todayISO()}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="co-delivery">Expected Delivery Date <span class="req">*</span></label>
              <input type="date" id="co-delivery" class="form-control" value="${LD.UI.daysFromNowISO(2)}" required />
            </div>
            <div class="form-group full">
              <label class="form-label" for="co-notes">Notes / Special Wash Instructions</label>
              <textarea id="co-notes" class="form-textarea" style="min-height:66px;" placeholder="e.g. Separate white shirts, express steam press..."></textarea>
            </div>
          </div>
        </form>
      `,
      footerHTML: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="create-order-form" class="btn btn-primary" id="co-submit-btn">
          <i data-lucide="check"></i> Save Laundry Order
        </button>
      `
    });

    const pgSelect = modal.querySelector('#co-pg');
    const custSelect = modal.querySelector('#co-customer');
    const itemsBox = modal.querySelector('#co-items-container');
    const rateLabel = modal.querySelector('#co-rate-label');
    const summaryLinesEl = modal.querySelector('#co-summary-lines');
    const totalPcsEl = modal.querySelector('#co-total-pcs');
    const grandTotalEl = modal.querySelector('#co-grand-total');

    function updateStepper(selectedItemsCount) {
      const hasCust = Boolean(custSelect.value);
      const chips = modal.querySelectorAll('#order-stepper .step-chip');
      chips.forEach(ch => {
        const s = Number(ch.dataset.step);
        ch.classList.remove('active', 'done');
        if (s === 1) ch.classList.add('done');
        else if (s === 2) ch.classList.add(hasCust ? 'done' : 'active');
        else if (s === 3) ch.classList.add(selectedItemsCount > 0 ? 'done' : hasCust ? 'active' : '');
        else if (s === 4 && selectedItemsCount > 0 && hasCust) ch.classList.add('active');
      });
    }

    function updateLiveSummary() {
      const pgId = pgSelect.value;
      const pricing = LD.Storage.getPricing(pgId).filter(it => it.active);
      const chosen = [];
      pricing.forEach(item => {
        const qty = Number(itemQuantities[item.id] || 0);
        if (qty > 0) {
          chosen.push({
            name: item.name,
            qty,
            unitPrice: Number(item.price),
            total: qty * Number(item.price)
          });
        }
      });

      const totalPcs = chosen.reduce((s, x) => s + x.qty, 0);
      const grandTotal = chosen.reduce((s, x) => s + x.total, 0);

      totalPcsEl.textContent = `${totalPcs} piece${totalPcs === 1 ? '' : 's'}`;
      grandTotalEl.textContent = LD.UI.formatCurrency(grandTotal);

      if (!chosen.length) {
        summaryLinesEl.innerHTML = `<span class="text-muted fs-xs">Adjust item quantities above to calculate the bill automatically.</span>`;
      } else {
        summaryLinesEl.innerHTML = chosen.map(it => `
          <div class="flex items-center justify-between">
            <span>${LD.UI.escapeHTML(it.name)}: <strong>${it.qty}</strong> &times; ${LD.UI.formatCurrency(it.unitPrice)}</span>
            <span class="num fw-700">${LD.UI.formatCurrency(it.total)}</span>
          </div>
        `).join('');
      }
      updateStepper(chosen.length);
      return chosen;
    }

    function loadPGContext(pgId, preferCustomerId = '') {
      const allCustomers = LD.Storage.getCustomers().filter(c => c.pgId === pgId);
      const pgObj = LD.Storage.getPGById(pgId);
      const pricing = LD.Storage.getPricing(pgId).filter(it => it.active);
      itemQuantities = {};

      if (rateLabel && pgObj) {
        rateLabel.textContent = `${pgObj.name} Rate Card`;
      }

      if (!allCustomers.length) {
        custSelect.innerHTML = `<option value="">No customers in this PG yet</option>`;
      } else {
        custSelect.innerHTML = allCustomers.map(c =>
          `<option value="${c.id}" ${c.id === preferCustomerId ? 'selected' : ''}>${LD.UI.escapeHTML(c.name)} (Room ${LD.UI.escapeHTML(c.room)})</option>`
        ).join('');
      }

      if (!pricing.length) {
        itemsBox.innerHTML = `<div class="fs-sm text-muted" style="grid-column:1/-1;padding:1rem;background:var(--bg-subtle);border-radius:var(--radius-sm);">No active clothing types configured for this PG. Visit Pricing to add rates.</div>`;
      } else {
        itemsBox.innerHTML = pricing.map(item => `
          <div class="order-item-row" data-item-row="${item.id}">
            <div style="min-width:0;">
              <div class="fw-600 fs-sm truncate">${LD.UI.escapeHTML(item.name)}</div>
              <div class="fs-xs text-muted">${LD.UI.formatCurrency(item.price)} / piece</div>
            </div>
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-qty-minus="${item.id}" aria-label="Decrease ${LD.UI.escapeHTML(item.name)}">-</button>
              <input type="number" min="0" max="99" value="0" class="qty-input" data-qty-input="${item.id}" aria-label="Quantity for ${LD.UI.escapeHTML(item.name)}" />
              <button type="button" class="qty-btn" data-qty-plus="${item.id}" aria-label="Increase ${LD.UI.escapeHTML(item.name)}">+</button>
            </div>
          </div>
        `).join('');

        itemsBox.querySelectorAll('[data-qty-plus]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.qtyPlus;
            const input = itemsBox.querySelector(`[data-qty-input="${id}"]`);
            const next = Math.min(99, (parseInt(input.value, 10) || 0) + 1);
            input.value = next;
            itemQuantities[id] = next;
            itemsBox.querySelector(`[data-item-row="${id}"]`).classList.toggle('selected', next > 0);
            updateLiveSummary();
          });
        });

        itemsBox.querySelectorAll('[data-qty-minus]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.qtyMinus;
            const input = itemsBox.querySelector(`[data-qty-input="${id}"]`);
            const next = Math.max(0, (parseInt(input.value, 10) || 0) - 1);
            input.value = next;
            itemQuantities[id] = next;
            itemsBox.querySelector(`[data-item-row="${id}"]`).classList.toggle('selected', next > 0);
            updateLiveSummary();
          });
        });

        itemsBox.querySelectorAll('[data-qty-input]').forEach(input => {
          input.addEventListener('input', () => {
            const id = input.dataset.qtyInput;
            const val = Math.max(0, Math.min(99, parseInt(input.value, 10) || 0));
            itemQuantities[id] = val;
            itemsBox.querySelector(`[data-item-row="${id}"]`).classList.toggle('selected', val > 0);
            updateLiveSummary();
          });
        });
      }

      updateLiveSummary();
    }

    loadPGContext(initialPgId, preselect.customerId || '');

    pgSelect.addEventListener('change', () => loadPGContext(pgSelect.value));
    custSelect.addEventListener('change', () => updateLiveSummary());

    modal.querySelector('#create-order-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const pgId = pgSelect.value;
      const customerId = custSelect.value;
      const chosenItems = updateLiveSummary();

      if (!customerId) {
        LD.UI.showToast('Customer Required', 'Please select a customer from the chosen PG.', 'error');
        return;
      }
      if (!chosenItems.length) {
        LD.UI.showToast('No Items Selected', 'Add at least one clothing item to create an order.', 'error');
        return;
      }

      const created = LD.Storage.createOrder({
        pgId,
        customerId,
        dateReceived: modal.querySelector('#co-received').value || LD.UI.todayISO(),
        expectedDelivery: modal.querySelector('#co-delivery').value || LD.UI.daysFromNowISO(2),
        items: chosenItems,
        notes: modal.querySelector('#co-notes').value.trim(),
        status: 'Received'
      });

      LD.UI.closeModal();
      LD.UI.showToast('Order Created', `${created.id} logged for ${LD.UI.formatCurrency(created.totalAmount)}.`);
      if (LD.Navigation) LD.Navigation.renderShell();
      renderTable();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    populatePGFilter();

    const params = new URLSearchParams(window.location.search);
    if (params.get('pgId') && params.get('action') !== 'new') {
      const pgSel = document.getElementById('order-pg-filter');
      if (pgSel) pgSel.value = params.get('pgId');
    }

    renderTable();

    ['order-search', 'order-pg-filter', 'order-status-filter', 'order-payment-filter'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener(id === 'order-search' ? 'input' : 'change', () => {
          currentPage = 1;
          renderTable();
        });
      }
    });

    // Clickable pipeline cards filter the table
    document.querySelectorAll('.pipeline-card[data-pipeline-status]').forEach(card => {
      card.addEventListener('click', () => {
        const statusSel = document.getElementById('order-status-filter');
        if (!statusSel) return;
        const target = card.dataset.pipelineStatus;
        statusSel.value = statusSel.value === target ? 'all' : target;
        currentPage = 1;
        renderTable();
      });
    });

    const newBtn = document.getElementById('btn-new-order');
    if (newBtn) {
      newBtn.addEventListener('click', () => openCreateOrderModal());
    }

    if (params.get('action') === 'new') {
      openCreateOrderModal({
        pgId: params.get('pgId') || '',
        customerId: params.get('customerId') || ''
      });
    }
  });
})(window.LaundryDesk);