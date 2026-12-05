/**
* LaundryDesk Multi-PG Management Controller
*/
(function (LD) {
  async function renderPGPage() {
    const { data: pgs, error } = await window.db
      .from('pgs')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Failed to load PGs:', error);
      LD.UI.showToast('Database Error', 'Could not load PG accommodations.', 'error');
      return;
    }

    const allData = LD.Storage.getAll();

    const data = {
      ...allData,
      pgs: (pgs || []).map(pg => ({
        id: pg.id,
        name: pg.name,
        address: pg.address || '',
        contactPerson: '',
        contactNumber: pg.contact_number || '',
        status: pg.is_active ? 'active' : 'inactive',
        notes: '',
        accent: ''
      }))
    };
    const q = (document.getElementById('pg-search')?.value || '').trim().toLowerCase();
    const statusFilter = document.getElementById('pg-status-filter')?.value || 'all';

    // Top KPI counters
    const activePGs = data.pgs.filter(p => p.status === 'active').length;
    const totalBilled = data.orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);

    LD.UI.animateCounter(document.getElementById('pg-stat-total'), data.pgs.length, false, 450);
    LD.UI.animateCounter(document.getElementById('pg-stat-active'), activePGs, false, 450);
    LD.UI.animateCounter(document.getElementById('pg-stat-customers'), data.customers.length, false, 450);
    LD.UI.animateCounter(document.getElementById('pg-stat-revenue'), totalBilled, true, 450);

    let filtered = data.pgs.slice();
    if (q) {
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.contactPerson.toLowerCase().includes(q) ||
        p.contactNumber.toLowerCase().includes(q)
      );
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(p => p.status === statusFilter);
    }

    const grid = document.getElementById('pg-cards-grid');
    if (!grid) return;

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="card" style="grid-column:1/-1;">
          <div class="empty-state">
            <div class="empty-state-icon"><i data-lucide="building-2"></i></div>
            <h4>No PG accommodations found</h4>
            <p>Adjust your search filters or add a new PG accommodation to start onboarding residents.</p>
          </div>
        </div>
      `;
      LD.UI.refreshIcons();
      return;
    }

    grid.innerHTML = filtered.map(pg => {
      const stats = LD.Storage.getPGStats(pg.id, data);
      return `
        <article class="pg-card stagger-item">
          <div class="pg-card-accent" style="background:${pg.accent || 'var(--grad-primary)'};"></div>
          <div class="pg-card-body">
            <div class="flex items-start justify-between gap-2">
              <div style="min-width:0;">
                <button type="button" class="fw-700" style="font-size:1.08rem;text-align:left;color:var(--text-main);" data-view-pg="${pg.id}">
                  ${LD.UI.escapeHTML(pg.name)}
                </button>
                <div class="fs-xs text-muted mt-1 flex items-center gap-1">
                  <i data-lucide="map-pin" style="width:13px;height:13px;flex-shrink:0;"></i>
                  <span class="truncate">${LD.UI.escapeHTML(pg.address)}</span>
                </div>
              </div>
              ${LD.UI.statusBadge(pg.status)}
            </div>

            <div class="flex items-center justify-between fs-xs text-secondary">
              <span><strong>Contact:</strong> ${LD.UI.escapeHTML(pg.contactPerson)}</span>
              <span>${LD.UI.escapeHTML(pg.contactNumber)}</span>
            </div>

            <div class="pg-stat-row">
              <div class="pg-stat-cell">
                <span class="pg-stat-label">Customers</span>
                <span class="pg-stat-val">${stats.customerCount}</span>
              </div>
              <div class="pg-stat-cell">
                <span class="pg-stat-label">Total Billed</span>
                <span class="pg-stat-val text-indigo">${LD.UI.formatCurrency(stats.totalBilled)}</span>
              </div>
              <div class="pg-stat-cell">
                <span class="pg-stat-label">Outstanding</span>
                <span class="pg-stat-val ${stats.outstanding > 0 ? 'text-coral' : 'text-teal'}">${LD.UI.formatCurrency(stats.outstanding)}</span>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between fs-xs mb-1">
                <span class="text-muted fw-600">Collection Progress</span>
                <span class="num fw-700 text-teal">${stats.collectionRate}%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill teal" style="width:${stats.collectionRate}%;"></div>
              </div>
            </div>
          </div>

          <div class="pg-card-footer">
            <button type="button" class="btn btn-soft btn-sm" data-view-pg="${pg.id}">
              <i data-lucide="layout-list"></i> Overview
            </button>
            <div class="flex items-center gap-1">
              <a href="pricing.html?pgId=${encodeURIComponent(pg.id)}" class="btn btn-secondary btn-sm" title="Manage PG Pricing">Rates</a>
              <button type="button" class="btn btn-secondary btn-icon" data-edit-pg="${pg.id}" title="Edit PG">
                <i data-lucide="pencil" style="width:15px;height:15px;"></i>
              </button>
              <button type="button" class="btn btn-secondary btn-icon" data-toggle-pg="${pg.id}" title="${pg.status === 'active' ? 'Deactivate PG' : 'Activate PG'}">
                <i data-lucide="power" style="width:15px;height:15px;color:${pg.status === 'active' ? 'var(--teal)' : 'var(--text-muted)'};"></i>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-view-pg]').forEach(btn => {
      btn.addEventListener('click', () => openPGDetailModal(btn.dataset.viewPg));
    });
    grid.querySelectorAll('[data-edit-pg]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pg = data.pgs.find(p => p.id === btn.dataset.editPg);
        if (pg) openPGFormModal(pg);
      });
    });
    grid.querySelectorAll('[data-toggle-pg]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const pgId = btn.dataset.togglePg;
        const pg = data.pgs.find(p => p.id === pgId);

        if (!pg) return;

        const newStatus = pg.status !== 'active';

        const { error } = await window.db
          .from('pgs')
          .update({ is_active: newStatus })
          .eq('id', pgId);

        if (error) {
          console.error('PG status update failed:', error);
          LD.UI.showToast('Update Failed', error.message, 'error');
          return;
        }

        LD.UI.showToast(
          newStatus ? 'PG Activated' : 'PG Deactivated',
          `${pg.name} is now ${newStatus ? 'active' : 'inactive'}.`,
          'info'
        );

        renderPGPage();
      });
    });

    LD.UI.refreshIcons();
  }

  function openPGFormModal(existing = null) {
    const isEdit = Boolean(existing);
    const modal = LD.UI.openModal({
      title: isEdit ? `Edit PG — ${LD.UI.escapeHTML(existing.name)}` : 'Add New PG Accommodation',
      bodyHTML: `
        <form id="pg-modal-form" class="form-grid">
          <div class="form-group full">
            <label class="form-label" for="pgf-name">PG Name <span class="req">*</span></label>
            <input type="text" id="pgf-name" class="form-control" placeholder="e.g. Maple Residency PG" value="${LD.UI.escapeHTML(existing?.name || '')}" required />
          </div>
          <div class="form-group full">
            <label class="form-label" for="pgf-address">Full Address <span class="req">*</span></label>
            <input type="text" id="pgf-address" class="form-control" placeholder="Street, Sector, Area, City" value="${LD.UI.escapeHTML(existing?.address || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="pgf-contact">Contact Person (Warden / Owner) <span class="req">*</span></label>
            <input type="text" id="pgf-contact" class="form-control" placeholder="e.g. Suresh Gupta" value="${LD.UI.escapeHTML(existing?.contactPerson || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="pgf-phone">Contact Number <span class="req">*</span></label>
            <input type="tel" id="pgf-phone" class="form-control" placeholder="+91 98XXX XXXXX" value="${LD.UI.escapeHTML(existing?.contactNumber || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="pgf-status">Status</label>
            <select id="pgf-status" class="form-select">
              <option value="active" ${(!existing || existing.status === 'active') ? 'selected' : ''}>Active</option>
              <option value="inactive" ${existing?.status === 'inactive' ? 'selected' : ''}>Inactive</option>
            </select>
          </div>
          <div class="form-group full">
            <label class="form-label" for="pgf-notes">Pickup Schedule &amp; Notes</label>
            <textarea id="pgf-notes" class="form-textarea" placeholder="Pickup days, gate rules, delivery window...">${LD.UI.escapeHTML(existing?.notes || '')}</textarea>
          </div>
        </form>
      `,
      footerHTML: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="pg-modal-form" class="btn btn-primary">${isEdit ? 'Save PG Details' : 'Create PG'}</button>
      `
    });

    modal.querySelector('#pg-modal-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = modal.querySelector('#pgf-name').value.trim();
      const address = modal.querySelector('#pgf-address').value.trim();
      const contactPerson = modal.querySelector('#pgf-contact').value.trim();
      const contactNumber = modal.querySelector('#pgf-phone').value.trim();
      const status = modal.querySelector('#pgf-status').value;
      const notes = modal.querySelector('#pgf-notes').value.trim();

      if (!name || !address || !contactPerson || !contactNumber) {
        LD.UI.showToast('Missing Fields', 'Please fill in all required PG information.', 'error');
        return;
      }

      const { data: { user }, error: authError } = await window.db.auth.getUser();

      if (authError || !user) {
        LD.UI.showToast('Authentication Error', 'Please log in again.', 'error');
        return;
      }

      const pgData = {
        owner_id: user.id,
        name,
        address,
        contact_number: contactNumber,
        is_active: status === 'active'
      };

      let query = window.db.from('pgs');

      if (existing) {
        query = query.update(pgData).eq('id', existing.id);
      } else {
        query = query.insert(pgData);
      }

      const { error } = await query;

      if (error) {
        console.error('PG save failed:', error);
        LD.UI.showToast('Save Failed', error.message, 'error');
        return;
      }

      LD.UI.closeModal();
      LD.UI.showToast(
        isEdit ? 'PG Updated' : 'New PG Added',
        isEdit ? `${name} details updated.` : `${name} added with a default clothing rate card.`
      );
      renderPGPage();
    });
  }

  function openPGDetailModal(pgId) {
    const data = LD.Storage.getAll();
    const pg = data.pgs.find(p => p.id === pgId);
    if (!pg) return;

    const stats = LD.Storage.getPGStats(pg.id, data);
    const customers = data.customers.filter(c => c.pgId === pg.id);
    const pricing = (data.pricing[pg.id] || []).filter(it => it.active);
    const recentOrders = data.orders
      .filter(o => o.pgId === pg.id)
      .sort((a, b) => b.dateReceived.localeCompare(a.dateReceived))
      .slice(0, 5);

    LD.UI.openModal({
      title: `PG Detailed Overview`,
      size: 'modal-lg',
      bodyHTML: `
        <div class="summary-box mb-3">
          <div class="flex items-start justify-between flex-wrap gap-2">
            <div>
              <div class="flex items-center gap-2">
                <h3 style="font-size:1.2rem;">${LD.UI.escapeHTML(pg.name)}</h3>
                ${LD.UI.statusBadge(pg.status)}
              </div>
              <div class="fs-sm text-secondary mt-1">${LD.UI.escapeHTML(pg.address)}</div>
              <div class="fs-xs text-muted mt-1">Warden / Contact: <strong>${LD.UI.escapeHTML(pg.contactPerson)}</strong> (${LD.UI.escapeHTML(pg.contactNumber)})</div>
            </div>
            <div class="flex gap-2 flex-wrap">
              <a href="orders.html?action=new&pgId=${encodeURIComponent(pg.id)}" class="btn btn-primary btn-sm"><i data-lucide="plus"></i> Add Order</a>
              <a href="pricing.html?pgId=${encodeURIComponent(pg.id)}" class="btn btn-secondary btn-sm"><i data-lucide="tags"></i> Edit Rates</a>
              <a href="customers.html?pgId=${encodeURIComponent(pg.id)}" class="btn btn-soft btn-sm"><i data-lucide="users"></i> Residents</a>
            </div>
          </div>
          ${pg.notes ? `<div class="fs-xs text-secondary mt-2" style="padding-top:0.65rem;border-top:1px solid var(--border-color);"><strong>Notes:</strong> ${LD.UI.escapeHTML(pg.notes)}</div>` : ''}
        </div>

        <div class="grid-4 mb-3">
          <div class="card" style="padding:0.9rem;">
            <div class="fs-xs text-muted fw-600">Residents</div>
            <div class="num fw-700" style="font-size:1.2rem;margin-top:0.2rem;">${stats.customerCount}</div>
          </div>
          <div class="card" style="padding:0.9rem;">
            <div class="fs-xs text-muted fw-600">Total Billed</div>
            <div class="num fw-700 text-indigo" style="font-size:1.2rem;margin-top:0.2rem;">${LD.UI.formatCurrency(stats.totalBilled)}</div>
          </div>
          <div class="card" style="padding:0.9rem;">
            <div class="fs-xs text-muted fw-600">Collected</div>
            <div class="num fw-700 text-teal" style="font-size:1.2rem;margin-top:0.2rem;">${LD.UI.formatCurrency(stats.totalCollected)}</div>
          </div>
          <div class="card" style="padding:0.9rem;">
            <div class="fs-xs text-muted fw-600">Outstanding</div>
            <div class="num fw-700 text-coral" style="font-size:1.2rem;margin-top:0.2rem;">${LD.UI.formatCurrency(stats.outstanding)}</div>
          </div>
        </div>

        <div class="grid-2">
          <div>
            <h4 class="fs-md mb-1">Active Rate Card (${pricing.length} items)</h4>
            <div class="flex-col gap-1" style="padding:0.85rem;background:var(--bg-subtle);border-radius:var(--radius-sm);">
              ${pricing.length ? pricing.map(it => `
                <div class="flex items-center justify-between fs-sm">
                  <span>${LD.UI.escapeHTML(it.name)}</span>
                  <span class="num fw-700">${LD.UI.formatCurrency(it.price)}</span>
                </div>
              `).join('') : '<span class="fs-xs text-muted">No active rates configured.</span>'}
            </div>
          </div>

          <div>
            <h4 class="fs-md mb-1">Recent Orders (${stats.totalOrders} total)</h4>
            <div class="flex-col gap-1">
              ${recentOrders.length ? recentOrders.map(o => {
        const c = customers.find(x => x.id === o.customerId);
        return `
                  <div class="activity-item" style="padding:0.6rem 0.75rem;">
                    <div style="min-width:0;">
                      <div class="fw-600 fs-xs truncate">${LD.UI.escapeHTML(o.id)} &bull; ${LD.UI.escapeHTML(c ? c.name : 'Resident')}</div>
                      <div class="fs-xs text-muted">${LD.UI.formatDate(o.dateReceived)} &bull; ${o.totalItems} pcs</div>
                    </div>
                    <div class="flex items-center gap-1">
                      <span class="num fw-700 fs-xs">${LD.UI.formatCurrency(o.totalAmount)}</span>
                      ${LD.UI.statusBadge(o.status)}
                    </div>
                  </div>
                `;
      }).join('') : '<div class="fs-xs text-muted" style="padding:0.85rem;background:var(--bg-subtle);border-radius:var(--radius-sm);">No orders recorded yet for this PG.</div>'}
            </div>
          </div>
        </div>
      `,
      footerHTML: `<button type="button" class="btn btn-secondary" data-close-modal>Close</button>`
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderPGPage();

    const searchEl = document.getElementById('pg-search');
    const statusEl = document.getElementById('pg-status-filter');
    if (searchEl) searchEl.addEventListener('input', renderPGPage);
    if (statusEl) statusEl.addEventListener('change', renderPGPage);

    const addBtn = document.getElementById('btn-add-pg');
    if (addBtn) addBtn.addEventListener('click', () => openPGFormModal(null));
  });
})(window.LaundryDesk);