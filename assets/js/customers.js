/**
 * LaundryDesk Customer Management Controller
 */
const LD = window.LaundryDesk;
let customerPageData = null;

async function loadCustomerPageData() {
  const { data: pgs, error: pgError } = await window.db
    .from('pgs')
    .select('*')
    .order('created_at', { ascending: true });

  if (pgError) {
    console.error('PG loading failed:', pgError);
    LD.UI.showToast('Database Error', 'Could not load PGs.', 'error');
    return false;
  }

  const { data: customers, error: customerError } = await window.db
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false });

  if (customerError) {
    console.error('Customer loading failed:', customerError);
    LD.UI.showToast('Database Error', 'Could not load customers.', 'error');
    return false;
  }

  const localData = LD.Storage.getAll();

  customerPageData = {
    ...localData,

    pgs: (pgs || []).map(pg => ({
      id: pg.id,
      name: pg.name,
      address: pg.address || '',
      contactPerson: '',
      contactNumber: pg.contact_number || '',
      status: pg.is_active ? 'active' : 'inactive',
      notes: '',
      accent: ''
    })),

    customers: (customers || []).map(c => ({
      id: c.id,
      pgId: c.pg_id,
      name: c.full_name,
      phone: c.phone || '',
      room: c.room_number || '',
      email: c.email || '',
      address: c.address || '',
      notes: c.notes || '',
      isActive: c.is_active,
      joiningDate: c.created_at
    }))
  };

  return true;
}

(function (LD) {
  let currentPage = 1;
  const PAGE_SIZE = 8;

  async function populatePGFilter() {
    const select = document.getElementById('cust-pg-filter');
    if (!select) return;

    const { data: pgs, error } = await window.db
      .from('pgs')
      .select('id, name')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Failed to load PG filters:', error);
      LD.UI.showToast('Database Error', 'Could not load PG list.', 'error');
      return;
    }

    const prev = select.value || 'all';

    select.innerHTML = '<option value="all">All PGs</option>' +
      (pgs || []).map(p =>
        `<option value="${p.id}">${LD.UI.escapeHTML(p.name)}</option>`
      ).join('');

    select.value = prev;
  }


  function getFilteredRows() {
    const data = customerPageData;

    if (!data) return [];

    const q = (document.getElementById('cust-search')?.value || '').trim().toLowerCase();
    const pgId = document.getElementById('cust-pg-filter')?.value || 'all';
    const status = document.getElementById('cust-status-filter')?.value || 'all';
    const sortBy = document.getElementById('cust-sort')?.value || 'outstanding-desc';

    let rows = data.customers
      .filter(c => c.isActive)
      .map(c => {
        const pg = data.pgs.find(p => p.id === c.pgId);
        const fin = LD.Storage.getCustomerFinancials(c.id, data);
        return { customer: c, pg, fin };
      });

    if (q) {
      rows = rows.filter(r =>
        (r.customer.name || '').toLowerCase().includes(q) ||
        (r.customer.room || '').toLowerCase().includes(q) ||
        (r.customer.phone || '').toLowerCase().includes(q) ||
        (r.pg?.name || '').toLowerCase().includes(q)
      );
    }

    if (pgId !== 'all') {
      rows = rows.filter(r => r.customer.pgId === pgId);
    }

    if (status !== 'all') {
      rows = rows.filter(r => r.fin.paymentStatus === status);
    }

    rows.sort((a, b) => {
      if (sortBy === 'outstanding-desc') return b.fin.outstanding - a.fin.outstanding;
      if (sortBy === 'billed-desc') return b.fin.totalBilled - a.fin.totalBilled;
      if (sortBy === 'name-asc') return a.customer.name.localeCompare(b.customer.name);
      if (sortBy === 'newest') return (b.customer.joiningDate || '').localeCompare(a.customer.joiningDate || '');
      return 0;
    });

    return rows;
  }


  function renderStats(rows) {
    const totalBilled = rows.reduce((s, r) => s + r.fin.totalBilled, 0);
    const totalPaid = rows.reduce((s, r) => s + r.fin.totalPaid, 0);
    const totalOutstanding = rows.reduce((s, r) => s + r.fin.outstanding, 0);

    LD.UI.animateCounter(document.getElementById('cust-stat-total'), rows.length, false, 450);
    LD.UI.animateCounter(document.getElementById('cust-stat-billed'), totalBilled, true, 450);
    LD.UI.animateCounter(document.getElementById('cust-stat-collected'), totalPaid, true, 450);
    LD.UI.animateCounter(document.getElementById('cust-stat-outstanding'), totalOutstanding, true, 450);
  }

  function renderTable() {
    const rows = getFilteredRows();
    renderStats(rows);

    const tbody = document.getElementById('customers-tbody');
    const pagEl = document.getElementById('customers-pagination');
    if (!tbody) return;

    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;

    const slice = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    if (!slice.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8">
            <div class="empty-state">
              <div class="empty-state-icon"><i data-lucide="users"></i></div>
              <h4>No customers match your filters</h4>
              <p>Try adjusting the search term or add a new resident to start logging laundry orders.</p>
            </div>
          </td>
        </tr>
      `;
      LD.UI.renderPagination(pagEl, 0, 1, PAGE_SIZE, () => { });
      LD.UI.refreshIcons();
      return;
    }

    tbody.innerHTML = slice.map(({ customer, pg, fin }) => `
      <tr>
        <td>
          <div class="flex items-center gap-2">
            <div class="activity-avatar" style="background:var(--lavender);color:var(--indigo);">${LD.UI.getInitials(customer.name)}</div>
            <div>
              <button type="button" class="fw-700" style="text-align:left;color:var(--text-main);" data-view-customer="${customer.id}">
                ${LD.UI.escapeHTML(customer.name)}
              </button>
              <div class="fs-xs text-muted">${LD.UI.escapeHTML(customer.phone)}</div>
            </div>
          </div>
        </td>
        <td>
          <div class="fw-600 fs-sm">${LD.UI.escapeHTML(pg ? pg.name : 'Unassigned')}</div>
          <div class="fs-xs text-muted">Room ${LD.UI.escapeHTML(customer.room)}</div>
        </td>
        <td class="table-num fw-600">${fin.totalClothes} pcs</td>
        <td class="table-num fw-600">${LD.UI.formatCurrency(fin.totalBilled)}</td>
        <td class="table-num fw-600 text-teal">${LD.UI.formatCurrency(fin.totalPaid)}</td>
        <td class="table-num fw-700 ${fin.outstanding > 0 ? 'text-coral' : 'text-muted'}">${LD.UI.formatCurrency(fin.outstanding)}</td>
        <td>${LD.UI.statusBadge(fin.paymentStatus)}</td>
        <td>
          <div class="flex items-center justify-end gap-1">
            <button type="button" class="btn btn-soft btn-icon" data-view-customer="${customer.id}" title="View Profile">
              <i data-lucide="eye" style="width:15px;height:15px;"></i>
            </button>
            <button type="button" class="btn btn-secondary btn-icon" data-edit-customer="${customer.id}" title="Edit Customer">
              <i data-lucide="pencil" style="width:15px;height:15px;"></i>
            </button>
            <button type="button" class="btn btn-danger btn-icon" data-delete-customer="${customer.id}" title="Delete Customer">
              <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-view-customer]').forEach(btn => {
      btn.addEventListener('click', () => openCustomerProfile(btn.dataset.viewCustomer));
    });
    tbody.querySelectorAll('[data-edit-customer]').forEach(btn => {
      btn.addEventListener('click', () => openCustomerForm(LD.Storage.getCustomerById(btn.dataset.editCustomer)));
    });
    tbody.querySelectorAll('[data-delete-customer]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cust = LD.Storage.getCustomerById(btn.dataset.deleteCustomer);
        if (!cust) return;
        LD.UI.confirmDialog({
          title: 'Delete Customer',
          message: `Remove ${cust.name} (Room ${cust.room}) along with their order and payment records? This cannot be undone.`,
          confirmText: 'Delete Customer',
          danger: true,
          onConfirm: () => {
            LD.Storage.deleteCustomer(cust.id);
            LD.UI.showToast('Customer Deleted', `${cust.name} has been removed.`);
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


  function openCustomerForm(existing = null) {
    const pgs = customerPageData?.pgs.filter(p => p.status === 'active') || [];

    if (!pgs.length) {
      LD.UI.showToast('No PG Found', 'Please add at least one active PG first.', 'error');
      return;
    }

    const isEdit = Boolean(existing);

    const modal = LD.UI.openModal({
      title: isEdit ? `Edit Customer — ${LD.UI.escapeHTML(existing.name)}` : 'Add New Customer',
      bodyHTML: `
        <form id="customer-modal-form" class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="cf-name">Full Name <span class="req">*</span></label>
            <input type="text" id="cf-name" class="form-control" placeholder="e.g. Rohan Kulkarni" value="${LD.UI.escapeHTML(existing?.name || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="cf-pg">Associated PG <span class="req">*</span></label>
            <select id="cf-pg" class="form-select" required>
              ${pgs.map(p => `<option value="${p.id}" ${existing?.pgId === p.id ? 'selected' : ''}>${LD.UI.escapeHTML(p.name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="cf-room">Room Number <span class="req">*</span></label>
            <input type="text" id="cf-room" class="form-control" placeholder="e.g. 204-B" value="${LD.UI.escapeHTML(existing?.room || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="cf-phone">Phone Number <span class="req">*</span></label>
            <input type="tel" id="cf-phone" class="form-control" placeholder="10-digit mobile number" value="${LD.UI.escapeHTML(existing?.phone || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="cf-notes">Laundry Preferences / Notes</label>
            <textarea id="cf-notes" class="form-textarea" placeholder="Optional wash preferences, billing reminders...">${LD.UI.escapeHTML(existing?.notes || '')}</textarea>
          </div>
        </form>
      `,
      footerHTML: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="customer-modal-form" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Customer'}</button>
      `
    });

    modal.querySelector('#customer-modal-form').addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = modal.querySelector('#cf-name').value.trim();
      const pgId = modal.querySelector('#cf-pg').value;
      const room = modal.querySelector('#cf-room').value.trim();
      const phone = modal.querySelector('#cf-phone').value.trim();
      const notes = modal.querySelector('#cf-notes').value.trim();

      if (!name || !room || !phone || !pgId) {
        LD.UI.showToast('Validation Error', 'Please complete all required fields.', 'error');
        return;
      }

      const customerData = {
        pg_id: pgId,
        full_name: name,
        room_number: room,
        phone,
        notes
      };

      let query = window.db.from('customers');

      if (existing) {
        query = query.update(customerData).eq('id', existing.id);
      } else {
        query = query.insert(customerData);
      }

      const { error } = await query;

      if (error) {
        console.error('Customer save failed:', error);
        LD.UI.showToast('Save Failed', error.message, 'error');
        return;
      }

      LD.UI.closeModal();

      LD.UI.showToast(
        isEdit ? 'Customer Updated' : 'Customer Added',
        `${name} (${room}) saved successfully.`
      );

      await loadCustomerPageData();
      renderTable();
    });
  }


  function openCustomerProfile(customerId) {
    const data = LD.Storage.getAll();
    const customer = data.customers.find(c => c.id === customerId);
    if (!customer) return;
    const pg = data.pgs.find(p => p.id === customer.pgId);
    const fin = LD.Storage.getCustomerFinancials(customer.id, data);
    const payMap = LD.Storage.getOrderPaymentMap(data);

    const custOrders = data.orders
      .filter(o => o.customerId === customer.id)
      .sort((a, b) => b.dateReceived.localeCompare(a.dateReceived));

    const custPayments = data.payments
      .filter(p => p.customerId === customer.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    LD.UI.openModal({
      title: `Customer Profile`,
      size: 'modal-lg',
      bodyHTML: `
        <div class="summary-box mb-3">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <div class="flex items-center gap-3">
              <div class="profile-avatar" style="width:52px;height:52px;font-size:1.1rem;border-radius:14px;">${LD.UI.getInitials(customer.name)}</div>
              <div>
                <h3 style="font-size:1.22rem;">${LD.UI.escapeHTML(customer.name)}</h3>
                <div class="fs-sm text-secondary">${LD.UI.escapeHTML(pg ? pg.name : 'Unassigned')} &bull; Room ${LD.UI.escapeHTML(customer.room)}</div>
                <div class="fs-xs text-muted mt-1">Phone: ${LD.UI.escapeHTML(customer.phone)} &bull; Joined ${LD.UI.formatDate(customer.joiningDate)}</div>
              </div>
            </div>
            <div class="flex gap-2 flex-wrap">
              <a href="orders.html?action=new&pgId=${encodeURIComponent(customer.pgId)}&customerId=${encodeURIComponent(customer.id)}" class="btn btn-primary btn-sm">
                <i data-lucide="plus"></i> New Order
              </a>
              ${fin.outstanding > 0 ? `
                <a href="payments.html?action=new&customerId=${encodeURIComponent(customer.id)}" class="btn btn-teal btn-sm">
                  <i data-lucide="indian-rupee"></i> Record Payment
                </a>
              ` : ''}
            </div>
          </div>
          ${customer.notes ? `<div class="fs-xs text-secondary mt-2" style="padding-top:0.65rem;border-top:1px solid var(--border-color);"><strong>Notes:</strong> ${LD.UI.escapeHTML(customer.notes)}</div>` : ''}
        </div>

        <div class="grid-4 mb-3">
          <div class="card" style="padding:0.95rem;">
            <div class="fs-xs text-muted fw-600">Total Clothes</div>
            <div class="num fw-700" style="font-size:1.25rem;margin-top:0.2rem;">${fin.totalClothes} pcs</div>
          </div>
          <div class="card" style="padding:0.95rem;">
            <div class="fs-xs text-muted fw-600">Total Billed</div>
            <div class="num fw-700" style="font-size:1.25rem;margin-top:0.2rem;">${LD.UI.formatCurrency(fin.totalBilled)}</div>
          </div>
          <div class="card" style="padding:0.95rem;">
            <div class="fs-xs text-muted fw-600">Total Paid</div>
            <div class="num fw-700 text-teal" style="font-size:1.25rem;margin-top:0.2rem;">${LD.UI.formatCurrency(fin.totalPaid)}</div>
          </div>
          <div class="card" style="padding:0.95rem;">
            <div class="fs-xs text-muted fw-600">Outstanding</div>
            <div class="num fw-700 ${fin.outstanding > 0 ? 'text-coral' : 'text-teal'}" style="font-size:1.25rem;margin-top:0.2rem;">${LD.UI.formatCurrency(fin.outstanding)}</div>
          </div>
        </div>

        <h4 class="fs-md mb-1">Laundry Order History (${custOrders.length})</h4>
        <div class="table-wrap mb-3" style="border:1px solid var(--border-color);">
          <table class="data-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Received</th>
                <th>Breakdown</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${custOrders.length ? custOrders.map(o => {
        const pInfo = payMap[o.id] || { status: 'Unpaid' };
        const summary = o.items.map(it => `${it.name} × ${it.qty}`).join(', ');
        return `
                  <tr>
                    <td class="fw-700">${LD.UI.escapeHTML(o.id)}</td>
                    <td class="fs-xs">${LD.UI.formatDate(o.dateReceived)}</td>
                    <td class="fs-xs text-secondary">${LD.UI.escapeHTML(summary)}</td>
                    <td class="table-num fw-700">${LD.UI.formatCurrency(o.totalAmount)}</td>
                    <td>${LD.UI.statusBadge(pInfo.status)}</td>
                    <td>${LD.UI.statusBadge(o.status)}</td>
                  </tr>
                `;
      }).join('') : `<tr><td colspan="6" class="text-muted fs-sm" style="text-align:center;padding:1.2rem;">No laundry orders recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>

        <h4 class="fs-md mb-1">Payment History (${custPayments.length})</h4>
        <div class="table-wrap" style="border:1px solid var(--border-color);">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Method</th>
                <th>Reference / Notes</th>
                <th style="text-align:right;">Amount Paid</th>
              </tr>
            </thead>
            <tbody>
              ${custPayments.length ? custPayments.map(p => `
                <tr>
                  <td class="fs-xs">${LD.UI.formatDate(p.date)}</td>
                  <td>${LD.UI.statusBadge(p.method)}</td>
                  <td class="fs-xs text-secondary">${LD.UI.escapeHTML(p.reference || p.notes || '—')}</td>
                  <td class="table-num fw-700 text-teal" style="text-align:right;">+${LD.UI.formatCurrency(p.amount)}</td>
                </tr>
              `).join('') : `<tr><td colspan="4" class="text-muted fs-sm" style="text-align:center;padding:1.2rem;">No payments recorded yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      `,
      footerHTML: `<button type="button" class="btn btn-secondary" data-close-modal>Close</button>`
    });
  }


  document.addEventListener('DOMContentLoaded', async () => {
    const loaded = await loadCustomerPageData();

    if (!loaded) return;

    await populatePGFilter();

    const params = new URLSearchParams(window.location.search);
    if (params.get('pgId')) {
      const pgSel = document.getElementById('cust-pg-filter');
      if (pgSel) pgSel.value = params.get('pgId');
    }

    renderTable();

    ['cust-search', 'cust-pg-filter', 'cust-status-filter', 'cust-sort'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener(id === 'cust-search' ? 'input' : 'change', () => {
          currentPage = 1;
          renderTable();
        });
      }
    });

    const addBtn = document.getElementById('btn-add-customer');
    if (addBtn) {
      addBtn.addEventListener('click', () => openCustomerForm(null));
    }
  });

})(window.LaundryDesk);