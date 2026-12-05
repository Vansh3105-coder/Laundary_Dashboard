/**
 * LaundryDesk Application Shell: Sidebar, Header, Mobile Drawer, Global Search & Notifications
 */
window.LaundryDesk = window.LaundryDesk || {};

(function (LD) {
  const PAGE_META = {
    dashboard: { title: 'Overview', section: 'Main', path: 'index.html' },
    orders: { title: 'Laundry Orders', section: 'Main', path: 'pages/orders.html' },
    customers: { title: 'Customers', section: 'Main', path: 'pages/customers.html' },
    'pg-management': { title: 'PG Management', section: 'Operations', path: 'pages/pg-management.html' },
    payments: { title: 'Payments', section: 'Operations', path: 'pages/payments.html' },
    pricing: { title: 'PG Pricing', section: 'Operations', path: 'pages/pricing.html' },
    expenses: { title: 'Expenses', section: 'Operations', path: 'pages/expenses.html' },
    reports: { title: 'Reports & Analytics', section: 'Insights', path: 'pages/reports.html' },
    settings: { title: 'Settings', section: 'Insights', path: 'pages/settings.html' }
  };

  let globalClickBound = false;

  function getBasePrefix() {
    const page = document.body.dataset.page || 'dashboard';
    return page === 'dashboard' ? '' : '../';
  }

  function resolveLink(relFromRoot) {
    return getBasePrefix() + relFromRoot;
  }

  function renderShell() {
    const activePage = document.body.dataset.page || 'dashboard';
    const meta = PAGE_META[activePage] || PAGE_META.dashboard;
    const settings = LD.Storage.getSettings();
    const data = LD.Storage.getAll();
    const pendingOrders = data.orders.filter(o => o.status !== 'Delivered');
    const pendingOrdersCount = pendingOrders.length;

    const sidebarEl = document.getElementById('sidebar');
    const topbarEl = document.getElementById('topbar');

    if (sidebarEl) {
      sidebarEl.innerHTML = `
        <div class="sidebar-header">
          <a href="${resolveLink('index.html')}" class="brand-link" data-nav-link>
            <img src="${resolveLink('assets/images/logo.svg')}" alt="LaundryDesk Logo" class="brand-logo" />
            <div class="brand-text">
              <span class="brand-name">LaundryDesk</span>
              <span class="brand-tagline">Multi-PG SaaS</span>
            </div>
          </a>
          <button type="button" class="sidebar-collapse-btn" id="sidebar-collapse-btn" title="Collapse or expand sidebar">
            <i data-lucide="panel-left-close"></i>
          </button>
        </div>

        <nav class="sidebar-nav" aria-label="Main Navigation">
          <div>
            <div class="nav-section-label">Main</div>
            <ul class="nav-list">
              <li>
                <a href="${resolveLink('index.html')}" class="nav-item ${activePage === 'dashboard' ? 'active' : ''}" data-nav="dashboard" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="layout-dashboard"></i></span>
                  <span class="nav-label">Overview</span>
                </a>
              </li>
              <li>
                <a href="${resolveLink('pages/customers.html')}" class="nav-item ${activePage === 'customers' ? 'active' : ''}" data-nav="customers" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="users"></i></span>
                  <span class="nav-label">Customers</span>
                </a>
              </li>
              <li>
                <a href="${resolveLink('pages/orders.html')}" class="nav-item ${activePage === 'orders' ? 'active' : ''}" data-nav="orders" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="shirt"></i></span>
                  <span class="nav-label">Laundry Orders</span>
                  ${pendingOrdersCount > 0 ? `<span class="nav-badge">${pendingOrdersCount}</span>` : ''}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <div class="nav-section-label">Operations</div>
            <ul class="nav-list">
              <li>
                <a href="${resolveLink('pages/pg-management.html')}" class="nav-item ${activePage === 'pg-management' ? 'active' : ''}" data-nav="pg-management" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="building-2"></i></span>
                  <span class="nav-label">PG Management</span>
                </a>
              </li>
              <li>
                <a href="${resolveLink('pages/payments.html')}" class="nav-item ${activePage === 'payments' ? 'active' : ''}" data-nav="payments" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="indian-rupee"></i></span>
                  <span class="nav-label">Payments</span>
                </a>
              </li>
              <li>
                <a href="${resolveLink('pages/pricing.html')}" class="nav-item ${activePage === 'pricing' ? 'active' : ''}" data-nav="pricing" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="tags"></i></span>
                  <span class="nav-label">Pricing</span>
                </a>
              </li>
              <li>
                <a href="${resolveLink('pages/expenses.html')}" class="nav-item ${activePage === 'expenses' ? 'active' : ''}" data-nav="expenses" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="receipt"></i></span>
                  <span class="nav-label">Expenses</span>
                </a>
              </li>
            </ul>
          </div>

          <div>
            <div class="nav-section-label">Insights</div>
            <ul class="nav-list">
              <li>
                <a href="${resolveLink('pages/reports.html')}" class="nav-item ${activePage === 'reports' ? 'active' : ''}" data-nav="reports" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="bar-chart-3"></i></span>
                  <span class="nav-label">Reports</span>
                </a>
              </li>
              <li>
                <a href="${resolveLink('pages/settings.html')}" class="nav-item ${activePage === 'settings' ? 'active' : ''}" data-nav="settings" data-nav-link>
                  <span class="nav-icon-wrap"><i data-lucide="settings"></i></span>
                  <span class="nav-label">Settings</span>
                </a>
              </li>
            </ul>
          </div>
        </nav>

        <div class="sidebar-footer">
          <a href="${resolveLink('pages/settings.html')}" class="sidebar-profile" data-nav-link>
            <div class="profile-avatar">${LD.UI.getInitials(settings.operatorName)}</div>
            <div class="profile-meta">
              <span class="profile-name">${LD.UI.escapeHTML(settings.operatorName)}</span>
              <span class="profile-role">${LD.UI.escapeHTML(settings.businessName)}</span>
            </div>
          </a>
        </div>
      `;
    }

    if (topbarEl) {
      const todayLabel = new Date().toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });

      const pendingPreview = pendingOrders.slice(0, 4);

      topbarEl.innerHTML = `
        <div class="topbar-left">
          <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Open navigation drawer">
            <i data-lucide="menu"></i>
          </button>
          <div class="page-title-group">
            <div class="breadcrumb">
              <span>LaundryDesk</span>
              <span>/</span>
              <span>${LD.UI.escapeHTML(meta.section)}</span>
            </div>
            <div class="topbar-page-title">${LD.UI.escapeHTML(meta.title)}</div>
          </div>
        </div>

        <div class="topbar-center">
          <div class="global-search-wrap">
            <i data-lucide="search"></i>
            <input type="text" class="global-search-input" id="global-search-input" placeholder="Search customers, orders, or PGs..." autocomplete="off" />
          </div>
          <div class="global-search-results hidden" id="global-search-results"></div>
        </div>

        <div class="topbar-right">
          <div class="date-chip">
            <i data-lucide="calendar" style="width:14px;height:14px;"></i>
            <span>${todayLabel}</span>
          </div>

          <a href="${resolveLink('pages/orders.html?action=new')}" class="btn btn-primary btn-sm" id="topbar-quick-order">
            <i data-lucide="plus"></i>
            <span class="topbar-quick-text">New Order</span>
          </a>

          <div class="dropdown-wrap">
            <button type="button" class="icon-btn" id="notif-btn" aria-label="Notifications">
              <i data-lucide="bell"></i>
              ${pendingOrdersCount > 0 ? '<span class="notif-dot"></span>' : ''}
            </button>
            <div class="dropdown-menu" id="notif-menu" style="min-width:305px;">
              <div class="dropdown-header flex items-center justify-between">
                <strong class="fs-sm">Active Laundry Queue</strong>
                <span class="badge badge-indigo">${pendingOrdersCount} pending</span>
              </div>
              ${pendingPreview.length ? pendingPreview.map(o => {
                const c = data.customers.find(x => x.id === o.customerId);
                return `
                  <a href="${resolveLink('pages/orders.html')}" class="dropdown-item" style="justify-content:space-between;" data-nav-link>
                    <div style="min-width:0;">
                      <div class="fw-600 truncate" style="color:var(--text-main);">${LD.UI.escapeHTML(o.id)} &bull; ${LD.UI.escapeHTML(c ? c.name : 'Customer')}</div>
                      <div class="fs-xs text-muted">Due ${LD.UI.formatDate(o.expectedDelivery)}</div>
                    </div>
                    ${LD.UI.statusBadge(o.status)}
                  </a>
                `;
              }).join('') : '<div class="fs-sm text-muted" style="padding:0.85rem;">All orders have been delivered!</div>'}
            </div>
          </div>

          <div class="dropdown-wrap">
            <button type="button" class="profile-avatar" id="profile-btn" style="cursor:pointer;" title="Account Menu">
              ${LD.UI.getInitials(settings.operatorName)}
            </button>
            <div class="dropdown-menu" id="profile-menu">
              <div class="dropdown-header">
                <div class="fw-700 fs-sm">${LD.UI.escapeHTML(settings.operatorName)}</div>
                <div class="fs-xs text-muted">${LD.UI.escapeHTML(settings.email)}</div>
              </div>
              <a href="${resolveLink('pages/settings.html')}" class="dropdown-item" data-nav-link>
                <i data-lucide="settings" style="width:16px;height:16px;"></i> Business Settings
              </a>
              <a href="${resolveLink('pages/reports.html')}" class="dropdown-item" data-nav-link>
                <i data-lucide="bar-chart-3" style="width:16px;height:16px;"></i> Financial Reports
              </a>
              <button type="button" class="dropdown-item" id="quick-theme-toggle">
                <i data-lucide="moon" style="width:16px;height:16px;"></i> Switch Theme
              </button>
            </div>
          </div>
        </div>
      `;
    }

    bindShellEvents();
    LD.UI.refreshIcons();
  }

  function bindShellEvents() {
    if (localStorage.getItem('ld_sidebar_collapsed') === '1' && window.innerWidth > 960) {
      document.body.classList.add('sidebar-collapsed');
    }

    const collapseBtn = document.getElementById('sidebar-collapse-btn');
    if (collapseBtn) {
      collapseBtn.addEventListener('click', () => {
        document.body.classList.toggle('sidebar-collapsed');
        const collapsed = document.body.classList.contains('sidebar-collapsed');
        localStorage.setItem('ld_sidebar_collapsed', collapsed ? '1' : '0');
      });
    }

    const mobileBtn = document.getElementById('mobile-menu-btn');
    const sidebar = document.getElementById('sidebar');
    let overlay = document.getElementById('sidebar-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'sidebar-overlay';
      overlay.className = 'sidebar-overlay';
      document.body.appendChild(overlay);
    }

    const closeDrawer = () => {
      if (sidebar) sidebar.classList.remove('mobile-open');
      overlay.classList.remove('active');
    };

    if (mobileBtn && sidebar) {
      mobileBtn.addEventListener('click', () => {
        sidebar.classList.add('mobile-open');
        overlay.classList.add('active');
      });
    }
    overlay.onclick = closeDrawer;

    // Smooth page transitions
    document.querySelectorAll('[data-nav-link]').forEach(link => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        if (!href || href.startsWith('#') || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        closeDrawer();
        const settings = LD.Storage.getSettings();
        if (settings.animations === false) {
          window.location.href = href;
          return;
        }
        document.body.classList.add('page-leaving');
        setTimeout(() => {
          window.location.href = href;
        }, 145);
      });
    });

    // Dropdown controls
    const notifBtn = document.getElementById('notif-btn');
    const notifMenu = document.getElementById('notif-menu');
    const profileBtn = document.getElementById('profile-btn');
    const profileMenu = document.getElementById('profile-menu');

    if (notifBtn && notifMenu) {
      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (profileMenu) profileMenu.classList.remove('open');
        notifMenu.classList.toggle('open');
      });
    }
    if (profileBtn && profileMenu) {
      profileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (notifMenu) notifMenu.classList.remove('open');
        profileMenu.classList.toggle('open');
      });
    }

    if (!globalClickBound) {
      document.addEventListener('click', (e) => {
        const nm = document.getElementById('notif-menu');
        const pm = document.getElementById('profile-menu');
        const sr = document.getElementById('global-search-results');
        if (nm && !e.target.closest('#notif-btn') && !e.target.closest('#notif-menu')) {
          nm.classList.remove('open');
        }
        if (pm && !e.target.closest('#profile-btn') && !e.target.closest('#profile-menu')) {
          pm.classList.remove('open');
        }
        if (sr && !e.target.closest('.topbar-center')) {
          sr.classList.add('hidden');
        }
      });
      globalClickBound = true;
    }

    const themeToggle = document.getElementById('quick-theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        const curr = LD.Storage.getSettings().theme || 'light';
        const next = curr === 'dark' ? 'light' : 'dark';
        LD.Storage.saveSettings({ theme: next });
        LD.UI.applyPreferences();
        LD.UI.showToast('Theme Updated', `Switched to ${next === 'dark' ? 'Dark' : 'Light'} mode.`, 'info');
        window.dispatchEvent(new CustomEvent('laundrydesk:theme-changed', { detail: { theme: next } }));
      });
    }

    // Global Search
    const searchInput = document.getElementById('global-search-input');
    const searchResults = document.getElementById('global-search-results');
    if (searchInput && searchResults) {
      searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim().toLowerCase();
        if (!q) {
          searchResults.classList.add('hidden');
          return;
        }
        const data = LD.Storage.getAll();
        const matchCustomers = data.customers.filter(c =>
          c.name.toLowerCase().includes(q) || c.room.toLowerCase().includes(q) || c.phone.includes(q)
        ).slice(0, 4);
        const matchOrders = data.orders.filter(o =>
          o.id.toLowerCase().includes(q) || o.status.toLowerCase().includes(q)
        ).slice(0, 4);
        const matchPGs = data.pgs.filter(p =>
          p.name.toLowerCase().includes(q) || p.address.toLowerCase().includes(q)
        ).slice(0, 3);

        if (!matchCustomers.length && !matchOrders.length && !matchPGs.length) {
          searchResults.innerHTML = `<div class="fs-sm text-muted" style="padding:0.9rem;text-align:center;">No matches for "${LD.UI.escapeHTML(q)}"</div>`;
          searchResults.classList.remove('hidden');
          return;
        }

        let html = '';
        if (matchCustomers.length) {
          html += `<div class="search-result-group">Customers</div>`;
          html += matchCustomers.map(c => {
            const pg = data.pgs.find(p => p.id === c.pgId);
            return `
              <a href="${resolveLink('pages/customers.html')}" class="search-result-item">
                <div>
                  <div class="fw-600 fs-sm">${LD.UI.escapeHTML(c.name)}</div>
                  <div class="fs-xs text-muted">Room ${LD.UI.escapeHTML(c.room)} &bull; ${LD.UI.escapeHTML(pg ? pg.name : '')}</div>
                </div>
                <span class="badge badge-sky">Customer</span>
              </a>
            `;
          }).join('');
        }
        if (matchOrders.length) {
          html += `<div class="search-result-group">Laundry Orders</div>`;
          html += matchOrders.map(o => {
            const c = data.customers.find(x => x.id === o.customerId);
            return `
              <a href="${resolveLink('pages/orders.html')}" class="search-result-item">
                <div>
                  <div class="fw-600 fs-sm">${LD.UI.escapeHTML(o.id)}</div>
                  <div class="fs-xs text-muted">${LD.UI.escapeHTML(c ? c.name : '')} &bull; ${LD.UI.formatCurrency(o.totalAmount)}</div>
                </div>
                ${LD.UI.statusBadge(o.status)}
              </a>
            `;
          }).join('');
        }
        if (matchPGs.length) {
          html += `<div class="search-result-group">PG Accommodations</div>`;
          html += matchPGs.map(p => `
            <a href="${resolveLink('pages/pg-management.html')}" class="search-result-item">
              <div>
                <div class="fw-600 fs-sm">${LD.UI.escapeHTML(p.name)}</div>
                <div class="fs-xs text-muted">${LD.UI.escapeHTML(p.address)}</div>
              </div>
              <span class="badge badge-indigo">PG</span>
            </a>
          `).join('');
        }
        searchResults.innerHTML = html;
        searchResults.classList.remove('hidden');
      });
    }
  }

  LD.Navigation = { renderShell, resolveLink };

  document.addEventListener('DOMContentLoaded', () => {
    renderShell();
  });
})(window.LaundryDesk);