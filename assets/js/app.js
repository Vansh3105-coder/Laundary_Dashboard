/**
 * LaundryDesk Core UI Utilities & Settings Controller
 */
window.LaundryDesk = window.LaundryDesk || {};

(function (LD) {
  function applyPreferences() {
    const settings = LD.Storage.getSettings();
    document.documentElement.setAttribute('data-theme', settings.theme || 'light');
    document.body.classList.toggle('compact-mode', Boolean(settings.compactMode));
    document.body.classList.toggle('reduce-motion', settings.animations === false);
  }

  function todayISO() {
    return new Date().toISOString().split('T')[0];
  }

  function daysFromNowISO(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toISOString().split('T')[0];
  }

  function formatCurrency(amount) {
    const settings = LD.Storage.getSettings();
    const sym = settings.currency || '₹';
    const num = Number(amount || 0);
    const sign = num < 0 ? '-' : '';
    return `${sign}${sym}${Math.abs(num).toLocaleString('en-IN')}`;
  }

  function formatDate(isoDate) {
    if (!isoDate) return '—';
    const d = new Date(isoDate + (isoDate.length === 10 ? 'T00:00:00' : ''));
    if (isNaN(d.getTime())) return isoDate;
    const settings = LD.Storage.getSettings();
    const fmt = settings.dateFormat || 'DD MMM YYYY';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (fmt === 'DD/MM/YYYY') return `${dd}/${mm}/${yyyy}`;
    if (fmt === 'YYYY-MM-DD') return `${yyyy}-${mm}-${dd}`;
    return `${dd} ${months[d.getMonth()]} ${yyyy}`;
  }

  function getInitials(name) {
    return (name || 'LD')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(w => (w[0] ? w[0].toUpperCase() : ''))
      .join('');
  }

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function statusBadge(status) {
    const map = {
      Received: 'badge-sky',
      Washing: 'badge-amber',
      Ready: 'badge-violet',
      Delivered: 'badge-teal',
      Paid: 'badge-teal',
      Partial: 'badge-amber',
      Unpaid: 'badge-coral',
      'No Orders': 'badge-muted',
      active: 'badge-teal',
      inactive: 'badge-muted',
      UPI: 'badge-indigo',
      Cash: 'badge-teal',
      'Bank Transfer': 'badge-violet',
      Other: 'badge-muted',
      Detergent: 'badge-indigo',
      Electricity: 'badge-amber',
      Water: 'badge-sky',
      Transportation: 'badge-violet',
      Equipment: 'badge-teal',
      Maintenance: 'badge-coral'
    };
    const cls = map[status] || 'badge-indigo';
    const label = status === 'active' ? 'Active' : status === 'inactive' ? 'Inactive' : status;
    return `<span class="badge ${cls}"><span class="badge-dot"></span>${escapeHTML(label)}</span>`;
  }

  function animateCounter(el, targetValue, isCurrency = false, duration = 620) {
    if (!el) return;
    const settings = LD.Storage.getSettings();
    const reduced = settings.animations === false || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const end = Number(targetValue || 0);
    if (reduced) {
      el.textContent = isCurrency ? formatCurrency(end) : end.toLocaleString('en-IN');
      return;
    }
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(end * eased);
      el.textContent = isCurrency ? formatCurrency(current) : current.toLocaleString('en-IN');
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = isCurrency ? formatCurrency(end) : end.toLocaleString('en-IN');
      }
    }
    requestAnimationFrame(step);
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  // Toast Notification System
  function ensureToastContainer() {
    let el = document.getElementById('ld-toast-container');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ld-toast-container';
      el.className = 'toast-container';
      document.body.appendChild(el);
    }
    return el;
  }

  function showToast(title, message = '', type = 'success') {
    const container = ensureToastContainer();
    const iconName = type === 'error' ? 'alert-circle' : type === 'info' ? 'info' : 'check-circle-2';
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-icon"><i data-lucide="${iconName}"></i></div>
      <div style="flex:1;min-width:0;">
        <div class="toast-title">${escapeHTML(title)}</div>
        ${message ? `<div class="toast-msg">${escapeHTML(message)}</div>` : ''}
      </div>
    `;
    container.appendChild(toast);
    refreshIcons();
    setTimeout(() => {
      toast.classList.add('hiding');
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  // Reusable Modal System
  let activeEscHandler = null;

  function openModal({ title, bodyHTML, footerHTML = '', size = '' }) {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.id = 'ld-modal-backdrop';
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog ${size}" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 class="modal-title">${title}</h3>
          <button type="button" class="modal-close" data-close-modal aria-label="Close modal">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div class="modal-body">${bodyHTML}</div>
        ${footerHTML ? `<div class="modal-footer">${footerHTML}</div>` : ''}
      </div>
    `;
    document.body.appendChild(backdrop);
    refreshIcons();

    requestAnimationFrame(() => backdrop.classList.add('open'));

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-close-modal]')) {
        closeModal();
      }
    });

    activeEscHandler = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', activeEscHandler);
    return backdrop;
  }

  function closeModal() {
    if (activeEscHandler) {
      document.removeEventListener('keydown', activeEscHandler);
      activeEscHandler = null;
    }
    const existing = document.getElementById('ld-modal-backdrop');
    if (existing) {
      existing.classList.remove('open');
      setTimeout(() => existing.remove(), 220);
    }
  }

  function confirmDialog({ title = 'Confirm Action', message, confirmText = 'Confirm', danger = true, onConfirm }) {
    const modal = openModal({
      title,
      size: 'modal-sm',
      bodyHTML: `<p class="text-secondary" style="font-size:0.92rem;line-height:1.6;">${escapeHTML(message)}</p>`,
      footerHTML: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="ld-confirm-yes">${escapeHTML(confirmText)}</button>
      `
    });
    modal.querySelector('#ld-confirm-yes').addEventListener('click', () => {
      closeModal();
      if (typeof onConfirm === 'function') onConfirm();
    });
  }

  // Reusable Pagination Renderer
  function renderPagination(containerEl, totalItems, currentPage, pageSize, onPageChange) {
    if (!containerEl) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (totalItems === 0) {
      containerEl.innerHTML = '';
      return;
    }
    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(totalItems, currentPage * pageSize);

    let buttonsHTML = `
      <button type="button" class="page-btn" data-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''}>Prev</button>
    `;
    for (let p = 1; p <= totalPages; p++) {
      if (totalPages > 6 && Math.abs(p - currentPage) > 1 && p !== 1 && p !== totalPages) {
        if (p === 2 || p === totalPages - 1) {
          buttonsHTML += `<span class="fs-xs text-muted" style="padding:0 4px;">...</span>`;
        }
        continue;
      }
      buttonsHTML += `<button type="button" class="page-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
    }
    buttonsHTML += `
      <button type="button" class="page-btn" data-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''}>Next</button>
    `;

    containerEl.innerHTML = `
      <div>Showing <strong>${start}–${end}</strong> of <strong>${totalItems}</strong> records</div>
      <div class="pagination-btns">${buttonsHTML}</div>
    `;

    containerEl.querySelectorAll('.page-btn[data-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextPage = parseInt(btn.dataset.page, 10);
        if (nextPage >= 1 && nextPage <= totalPages && nextPage !== currentPage) {
          onPageChange(nextPage);
        }
      });
    });
  }

  function exportCSV(filename, headers, rows) {
    const escapeCell = (val) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [
      headers.map(escapeCell).join(','),
      ...rows.map(r => r.map(escapeCell).join(','))
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('CSV Exported', `${filename} downloaded successfully.`, 'info');
  }

  // Settings Page Controller
  function initSettingsPage() {
    const form = document.getElementById('settings-form');
    if (!form) return;

    function hydrateForm() {
      const s = LD.Storage.getSettings();
      document.getElementById('set-business-name').value = s.businessName || '';
      document.getElementById('set-operator-name').value = s.operatorName || '';
      document.getElementById('set-phone').value = s.phone || '';
      document.getElementById('set-email').value = s.email || '';
      document.getElementById('set-address').value = s.address || '';
      document.getElementById('set-currency').value = s.currency || '₹';
      document.getElementById('set-date-format').value = s.dateFormat || 'DD MMM YYYY';
      document.getElementById('set-theme').value = s.theme || 'light';
      document.getElementById('set-compact').checked = Boolean(s.compactMode);
      document.getElementById('set-animations').checked = s.animations !== false;
    }

    hydrateForm();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const businessName = document.getElementById('set-business-name').value.trim();
      const operatorName = document.getElementById('set-operator-name').value.trim();
      if (!businessName || !operatorName) {
        showToast('Missing Information', 'Business name and operator name are required.', 'error');
        return;
      }

      const currency = document.getElementById('set-currency').value;
      LD.Storage.saveSettings({
        businessName,
        operatorName,
        phone: document.getElementById('set-phone').value.trim(),
        email: document.getElementById('set-email').value.trim(),
        address: document.getElementById('set-address').value.trim(),
        currency,
        currencyCode: currency === '$' ? 'USD' : 'INR',
        dateFormat: document.getElementById('set-date-format').value,
        theme: document.getElementById('set-theme').value,
        compactMode: document.getElementById('set-compact').checked,
        animations: document.getElementById('set-animations').checked
      });

      applyPreferences();
      if (LD.Navigation && typeof LD.Navigation.renderShell === 'function') {
        LD.Navigation.renderShell();
      }
      showToast('Settings Saved', 'Your business and display preferences are now active.');
    });

    const exportBtn = document.getElementById('btn-export-backup');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const json = LD.Storage.exportJSON();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `laundrydesk-backup-${todayISO()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('Backup Downloaded', 'Saved a complete JSON snapshot of your data.', 'info');
      });
    }

    const importInput = document.getElementById('input-import-backup');
    if (importInput) {
      importInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            LD.Storage.importJSON(reader.result);
            applyPreferences();
            hydrateForm();
            if (LD.Navigation) LD.Navigation.renderShell();
            showToast('Backup Restored', 'All PGs, customers, orders, and payments were restored.');
          } catch (err) {
            showToast('Restore Failed', err.message || 'Invalid JSON backup file.', 'error');
          }
          importInput.value = '';
        };
        reader.readAsText(file);
      });
    }

    const resetBtn = document.getElementById('btn-reset-demo');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        confirmDialog({
          title: 'Reset Demonstration Data',
          message: 'This will replace all current browser data with fresh LaundryDesk sample data across 4 PGs and 18 customers. Continue?',
          confirmText: 'Reset Data',
          danger: true,
          onConfirm: () => {
            LD.Storage.resetDemoData();
            applyPreferences();
            hydrateForm();
            if (LD.Navigation) LD.Navigation.renderShell();
            showToast('Sample Data Reset', 'Fresh demonstration records have been loaded.');
          }
        });
      });
    }
  }

  LD.UI = {
    applyPreferences,
    todayISO,
    daysFromNowISO,
    formatCurrency,
    formatDate,
    getInitials,
    escapeHTML,
    statusBadge,
    animateCounter,
    refreshIcons,
    showToast,
    openModal,
    closeModal,
    confirmDialog,
    renderPagination,
    exportCSV
  };

  document.addEventListener('DOMContentLoaded', () => {
    applyPreferences();
    if (document.body.dataset.page === 'settings') {
      initSettingsPage();
    }
  });
})(window.LaundryDesk);