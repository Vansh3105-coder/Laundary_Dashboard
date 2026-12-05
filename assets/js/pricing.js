/**
 * LaundryDesk PG-Specific Pricing Configuration Controller
 * Edits per-PG clothing rate cards without altering historical order amounts.
 */
(function (LD) {
  let activePgId = '';
  let draftItems = [];

  function populatePGSelector() {
    const select = document.getElementById('pricing-pg-select');
    if (!select) return;
    const pgs = LD.Storage.getPGs();
    select.innerHTML = pgs.map(p => `<option value="${p.id}">${LD.UI.escapeHTML(p.name)}</option>`).join('');

    const params = new URLSearchParams(window.location.search);
    const requested = params.get('pgId');
    if (requested && pgs.some(p => p.id === requested)) {
      activePgId = requested;
    } else if (pgs.length) {
      activePgId = pgs[0].id;
    }
    select.value = activePgId;
  }

  function loadPGPricing(pgId) {
    activePgId = pgId;
    draftItems = LD.Storage.getPricing(pgId).map(it => ({ ...it }));
    renderPricingRows();
    renderSummary();
  }

  function renderPricingRows() {
    const container = document.getElementById('pricing-list');
    if (!container) return;

    if (!draftItems.length) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon"><i data-lucide="tags"></i></div>
          <h4>No clothing items configured</h4>
          <p>Click "Add Clothing Type" to set up laundry rates for this PG.</p>
        </div>
      `;
      LD.UI.refreshIcons();
      return;
    }

    container.innerHTML = draftItems.map((item, idx) => `
      <div class="pricing-row ${item.active ? '' : 'inactive'}" data-price-idx="${idx}">
        <div class="form-group" style="gap:0.2rem;">
          <label class="fs-xs text-muted fw-600">Clothing Category</label>
          <input type="text" class="form-control" data-field="name" data-idx="${idx}" value="${LD.UI.escapeHTML(item.name)}" placeholder="e.g. Shirt" />
        </div>

        <div class="form-group" style="gap:0.2rem;">
          <label class="fs-xs text-muted fw-600">Rate per Piece (₹)</label>
          <input type="number" min="1" step="1" class="form-control num fw-700" data-field="price" data-idx="${idx}" value="${item.price}" />
        </div>

        <div class="flex items-center gap-2">
          <label class="toggle-switch" title="${item.active ? 'Active' : 'Inactive'}">
            <input type="checkbox" data-field="active" data-idx="${idx}" ${item.active ? 'checked' : ''} />
            <span class="toggle-track"></span>
          </label>
          <span class="fs-xs fw-600 ${item.active ? 'text-teal' : 'text-muted'}">${item.active ? 'Active' : 'Paused'}</span>
        </div>

        <div class="flex justify-end">
          <button type="button" class="btn btn-danger btn-icon" data-remove-idx="${idx}" title="Remove item">
            <i data-lucide="trash-2" style="width:15px;height:15px;"></i>
          </button>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('[data-field="name"]').forEach(inp => {
      inp.addEventListener('input', () => {
        draftItems[Number(inp.dataset.idx)].name = inp.value;
      });
    });

    container.querySelectorAll('[data-field="price"]').forEach(inp => {
      inp.addEventListener('input', () => {
        draftItems[Number(inp.dataset.idx)].price = Math.max(1, Number(inp.value) || 0);
        renderSummary();
      });
    });

    container.querySelectorAll('[data-field="active"]').forEach(chk => {
      chk.addEventListener('change', () => {
        draftItems[Number(chk.dataset.idx)].active = chk.checked;
        renderPricingRows();
        renderSummary();
      });
    });

    container.querySelectorAll('[data-remove-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.removeIdx);
        draftItems.splice(idx, 1);
        renderPricingRows();
        renderSummary();
      });
    });

    LD.UI.refreshIcons();
  }

  function renderSummary() {
    const pg = LD.Storage.getPGById(activePgId);
    const badgeEl = document.getElementById('pricing-pg-badge');
    const metaEl = document.getElementById('pricing-summary-meta');
    if (!metaEl) return;

    if (badgeEl) {
      badgeEl.textContent = pg ? pg.name : 'No PG Selected';
    }

    const activeItems = draftItems.filter(it => it.active);
    const avgRate = activeItems.length
      ? Math.round(activeItems.reduce((s, it) => s + Number(it.price || 0), 0) / activeItems.length)
      : 0;
    const minRate = activeItems.length ? Math.min(...activeItems.map(it => Number(it.price || 0))) : 0;
    const maxRate = activeItems.length ? Math.max(...activeItems.map(it => Number(it.price || 0))) : 0;

    // Sample bundle estimate using active items
    const sampleItems = activeItems.slice(0, 3);
    const sampleTotal = sampleItems.reduce((s, it, i) => s + Number(it.price) * (3 - i), 0);

    metaEl.innerHTML = `
      <div class="pg-stat-row">
        <div class="pg-stat-cell">
          <span class="pg-stat-label">Active Items</span>
          <span class="pg-stat-val text-indigo">${activeItems.length} / ${draftItems.length}</span>
        </div>
        <div class="pg-stat-cell">
          <span class="pg-stat-label">Average Rate</span>
          <span class="pg-stat-val text-teal">${LD.UI.formatCurrency(avgRate)}</span>
        </div>
        <div class="pg-stat-cell">
          <span class="pg-stat-label">Price Range</span>
          <span class="pg-stat-val">${LD.UI.formatCurrency(minRate)}–${LD.UI.formatCurrency(maxRate)}</span>
        </div>
      </div>

      <div class="summary-box">
        <div class="fs-xs fw-700 text-indigo mb-1">SAMPLE BILL PREVIEW (LIVE)</div>
        ${sampleItems.length ? `
          <div class="flex-col gap-1 fs-sm mb-2">
            ${sampleItems.map((it, i) => `
              <div class="flex items-center justify-between">
                <span>${LD.UI.escapeHTML(it.name)} &times; ${3 - i}</span>
                <span class="num fw-600">${LD.UI.formatCurrency(Number(it.price) * (3 - i))}</span>
              </div>
            `).join('')}
          </div>
          <div class="flex items-center justify-between" style="padding-top:0.55rem;border-top:1px solid var(--border-color);">
            <span class="fw-700 fs-sm">Estimated Bundle</span>
            <span class="num fw-700 text-indigo">${LD.UI.formatCurrency(sampleTotal)}</span>
          </div>
        ` : '<div class="fs-xs text-muted">Enable at least one clothing category to preview bills.</div>'}
      </div>

      <div class="fs-xs text-muted" style="line-height:1.6;">
        Tip: Pause seasonal items like Blankets or Jackets instead of deleting them, so you can re-enable them with one tap next season.
      </div>
    `;
  }

  function openAddCategoryModal() {
    const modal = LD.UI.openModal({
      title: 'Add Clothing Category',
      size: 'modal-sm',
      bodyHTML: `
        <form id="add-price-item-form" class="flex-col gap-3">
          <div class="form-group">
            <label class="form-label" for="np-name">Clothing Type Name <span class="req">*</span></label>
            <input type="text" id="np-name" class="form-control" placeholder="e.g. Kurta, Curtain, Track Pant" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="np-price">Price per Piece (₹) <span class="req">*</span></label>
            <input type="number" id="np-price" class="form-control" min="1" step="1" placeholder="e.g. 20" required />
          </div>
        </form>
      `,
      footerHTML: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="add-price-item-form" class="btn btn-primary">Add to List</button>
      `
    });

    modal.querySelector('#add-price-item-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = modal.querySelector('#np-name').value.trim();
      const price = Math.max(1, Number(modal.querySelector('#np-price').value) || 0);
      if (!name || price <= 0) {
        LD.UI.showToast('Invalid Input', 'Enter a valid item name and price.', 'error');
        return;
      }
      draftItems.push({
        id: 'pr-' + Date.now().toString(36),
        name,
        price,
        active: true
      });
      LD.UI.closeModal();
      renderPricingRows();
      renderSummary();
      LD.UI.showToast('Category Added', `Click "Save Configuration" to apply ${name} (${LD.UI.formatCurrency(price)}).`, 'info');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    populatePGSelector();
    if (activePgId) loadPGPricing(activePgId);

    const pgSelect = document.getElementById('pricing-pg-select');
    if (pgSelect) {
      pgSelect.addEventListener('change', () => loadPGPricing(pgSelect.value));
    }

    const addBtn = document.getElementById('btn-add-price-item');
    if (addBtn) addBtn.addEventListener('click', openAddCategoryModal);

    const saveBtn = document.getElementById('btn-save-pricing');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        if (!activePgId) return;
        const cleaned = draftItems.filter(it => it.name && it.name.trim() !== '');
        if (!cleaned.length) {
          LD.UI.showToast('Empty Rate Card', 'Add at least one valid clothing item before saving.', 'error');
          return;
        }
        LD.Storage.savePricing(activePgId, cleaned);
        draftItems = LD.Storage.getPricing(activePgId).map(it => ({ ...it }));
        renderPricingRows();
        renderSummary();
        const pg = LD.Storage.getPGById(activePgId);
        LD.UI.showToast('Pricing Saved', `${pg ? pg.name : 'PG'} rate card updated. Existing orders remain untouched.`);
      });
    }
  });
})(window.LaundryDesk);