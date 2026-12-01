import { IS_DEMO_MODE, STORE_ID, createInitialDemoDb, getFirebaseClients } from '../config/firebase-config.js';
import {
  subscribeAdminAuth,
  loginAdminWithEmail,
  loginAdminWithGoogle,
  logoutAdmin
} from '../services/auth-service.js';
import {
  subscribeTablesAdmin,
  createTable,
  setTableActive,
  bindDeviceToTable,
  resetTableSession
} from '../services/table-service.js';
import {
  subscribeCatalog,
  saveMenu,
  toggleMenuSoldOut,
  setMenuActive
} from '../services/menu-service.js';
import {
  subscribeOpenOrdersAdmin,
  transitionOrderStatus,
  updatePaymentStatus
} from '../services/order-service.js';
import { fetchSalesReport, buildReportCsvRows } from '../services/report-service.js';
import { subscribeSettings, saveSettings } from '../services/settings-service.js';
import {
  el,
  clearNode,
  showToast,
  openModal,
  unlockAudio,
  playNotificationChime
} from './dom-helpers.js';
import {
  formatKRW,
  formatKSTDateTime,
  formatKSTTime,
  formatOrderStatus,
  formatPaymentStatus,
  formatOptionsText,
  toKSTDateKey
} from '../utils/format.js';
import { downloadCsv } from '../utils/csv.js';

const state = {
  user: null,
  route: 'orders',
  settings: null,
  orders: [],
  knownOrderIds: new Set(),
  ordersInitialized: false,
  tables: [],
  devices: [],
  categories: [],
  menus: [],
  images: {},
  lastReport: null
};

let unsubs = [];

const dom = {
  modeBanner: document.getElementById('mode-banner'),
  viewLogin: document.getElementById('view-login'),
  loginForm: document.getElementById('login-form'),
  loginEmail: document.getElementById('login-email'),
  loginPassword: document.getElementById('login-password'),
  loginError: document.getElementById('login-error'),
  btnGoogleLogin: document.getElementById('btn-google-login'),
  adminShell: document.getElementById('admin-shell'),
  adminStoreName: document.getElementById('admin-store-name'),
  adminUserLabel: document.getElementById('admin-user-label'),
  navButtons: Array.from(document.querySelectorAll('.admin-nav-btn')),
  sections: {
    orders: document.getElementById('view-orders'),
    tables: document.getElementById('view-tables'),
    menu: document.getElementById('view-menu'),
    reports: document.getElementById('view-reports'),
    settings: document.getElementById('view-settings')
  },
  badgePendingOrders: document.getElementById('badge-pending-orders'),
  soundStatusBadge: document.getElementById('sound-status-badge'),
  ordersKpi: document.getElementById('orders-kpi'),
  ordersBoard: document.getElementById('orders-board'),
  tablesGrid: document.getElementById('tables-grid'),
  btnAddTable: document.getElementById('btn-add-table'),
  btnBindDevice: document.getElementById('btn-bind-device'),
  adminMenuList: document.getElementById('admin-menu-list'),
  btnSeedInitial: document.getElementById('btn-seed-initial'),
  btnAddMenu: document.getElementById('btn-add-menu'),
  reportStart: document.getElementById('report-start'),
  reportEnd: document.getElementById('report-end'),
  btnRunReport: document.getElementById('btn-run-report'),
  btnExportCsv: document.getElementById('btn-export-csv'),
  reportsKpi: document.getElementById('reports-kpi'),
  reportsTopMenus: document.getElementById('reports-top-menus'),
  reportsOrdersTable: document.getElementById('reports-orders-table'),
  settingsForm: document.getElementById('settings-form'),
  setName: document.getElementById('set-name'),
  setOpen: document.getElementById('set-open'),
  setClose: document.getElementById('set-close'),
  setOrderEnabled: document.getElementById('set-order-enabled'),
  setSoundEnabled: document.getElementById('set-sound-enabled'),
  btnTestChime: document.getElementById('btn-test-chime'),
  btnLogout: document.getElementById('btn-logout')
};

function setRoute(nextRoute) {
  const valid = ['orders', 'tables', 'menu', 'reports', 'settings'];
  state.route = valid.includes(nextRoute) ? nextRoute : 'orders';
  if (window.location.hash !== `#${state.route}`) {
    history.replaceState(null, '', `#${state.route}`);
  }
  dom.navButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.route === state.route));
  for (const [key, sec] of Object.entries(dom.sections)) {
    sec.classList.toggle('hidden', key !== state.route);
  }
  if (state.route === 'reports' && !state.lastReport) {
    runReport();
  }
}

function renderOrders() {
  const receivedCount = state.orders.filter((o) => o.status === 'received').length;
  const preparingCount = state.orders.filter((o) => o.status === 'preparing').length;
  const unpaidCount = state.orders.filter((o) => o.status !== 'cancelled' && o.paymentStatus === 'unpaid').length;
  dom.badgePendingOrders.textContent = String(receivedCount);

  clearNode(dom.ordersKpi);
  const kpis = [
    ['신규 접수', `${receivedCount}건`],
    ['제조 중', `${preparingCount}건`],
    ['미결제 주문', `${unpaidCount}건`],
    ['열린 세션 주문', `${state.orders.length}건`]
  ];
  for (const [label, val] of kpis) {
    dom.ordersKpi.appendChild(
      el('div', { className: 'card kpi-card' }, [
        el('div', { className: 'kpi-label', text: label }),
        el('div', { className: 'kpi-value', text: val })
      ])
    );
  }

  clearNode(dom.ordersBoard);
  if (state.orders.length === 0) {
    dom.ordersBoard.appendChild(
      el('div', { className: 'state-box' }, [
        el('h3', { text: '현재 진행 중인 주문이 없습니다' }),
        el('p', { text: '손님 테이블에서 주문이 들어오면 이곳에 실시간으로 표시됩니다.' })
      ])
    );
    return;
  }

  for (const order of state.orders) {
    const tbl = state.tables.find((t) => t.id === order.tableId);
    const tblLabel = order.tableNumber || tbl?.number || order.tableId;
    const isNew = order.status === 'received';

    const itemsEl = el('ul', { style: 'margin: 12px 0; display: flex; flex-direction: column; gap: 4px;' });
    for (const item of order.items || []) {
      itemsEl.appendChild(
        el('li', { style: 'display: flex; justify-content: space-between;' }, [
          el('span', { text: `${item.nameSnapshot} (${formatOptionsText(item.optionSnapshot)}) × ${item.quantity}` }),
          el('span', { className: 'price-num', text: formatKRW(item.lineTotal) })
        ])
      );
    }

    const actions = el('div', { style: 'display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px;' });
    if (order.status === 'received') {
      actions.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: '제조 시작',
          onClick: () => transitionOrderStatus(order.sessionId, order.id, 'preparing').catch((e) => showToast(e.message, 'error'))
        })
      );
    }
    if (order.status === 'preparing') {
      actions.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: '제조 완료',
          onClick: () => transitionOrderStatus(order.sessionId, order.id, 'ready').catch((e) => showToast(e.message, 'error'))
        })
      );
    }
    if (order.status !== 'cancelled') {
      if (order.paymentStatus === 'unpaid') {
        actions.appendChild(
          el('button', {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            text: '카운터 결제 확인',
            onClick: () => {
              if (!window.confirm('외부 결제가 실제로 완료되었나요? 결제 완료로 기록합니다.')) return;
              updatePaymentStatus(order.sessionId, order.id, 'paid', '카운터 결제 확인', state.user?.uid).catch((e) =>
                showToast(e.message, 'error')
              );
            }
          })
        );
      } else if (order.paymentStatus === 'paid') {
        actions.appendChild(
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-sm',
            text: '환불 정정',
            onClick: () => {
              const reason = window.prompt('실제 외부 환불 확인 후 환불 사유를 입력하세요:', '고객 요청 환불');
              if (!reason) return;
              updatePaymentStatus(order.sessionId, order.id, 'refunded', reason, state.user?.uid).catch((e) =>
                showToast(e.message, 'error')
              );
            }
          })
        );
      }

      actions.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-danger btn-sm',
          text: '주문 취소',
          onClick: () => {
            const reason = window.prompt('취소 사유를 입력하세요 (필수):', '고객 요청');
            if (!reason) return;
            transitionOrderStatus(order.sessionId, order.id, 'cancelled', reason).catch((e) =>
              showToast(e.message, 'error')
            );
          }
        })
      );
    }

    dom.ordersBoard.appendChild(
      el('article', { className: `card ${isNew ? 'alert-pulse' : ''}`, style: 'padding: var(--space-4); margin-bottom: var(--space-3);' }, [
        el('div', { style: 'display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;' }, [
          el('div', {}, [
            el('strong', { style: 'font-size: var(--text-xl); color: var(--color-brown);', text: `테이블 ${tblLabel}` }),
            el('span', { style: 'margin-left: 10px; color: var(--color-text-muted); font-size: var(--text-sm);', text: `${order.id.slice(-6).toUpperCase()} · ${formatKSTTime(order.createdAt)}` })
          ]),
          el('div', { style: 'display: flex; gap: 8px;' }, [
            el('span', { className: `badge badge-${order.status}`, text: formatOrderStatus(order.status) }),
            el('span', { className: `badge badge-${order.paymentStatus}`, text: formatPaymentStatus(order.paymentStatus) })
          ])
        ]),
        itemsEl,
        order.cancelReason
          ? el('p', { style: 'color: #B91C1C; font-weight: 700;', text: `취소 사유: ${order.cancelReason}` })
          : null,
        el('div', { style: 'display: flex; justify-content: space-between; align-items: center; border-top: 1px solid var(--color-beige); padding-top: 8px;' }, [
          el('strong', { text: '합계' }),
          el('strong', { className: 'price-num', style: 'font-size: var(--text-xl); color: var(--color-brown);', text: formatKRW(order.totalAmount) })
        ]),
        actions
      ])
    );
  }
}

function renderTables() {
  clearNode(dom.tablesGrid);
  for (const tbl of state.tables) {
    const sessOrders = state.orders.filter((o) => o.sessionId === tbl.currentSessionId);
    const unpaidSum = sessOrders
      .filter((o) => o.status !== 'cancelled' && o.paymentStatus === 'unpaid')
      .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
    const boundDevices = state.devices.filter((d) => d.tableId === tbl.id && d.active);

    dom.tablesGrid.appendChild(
      el('article', { className: 'card', style: `padding: var(--space-4); opacity: ${tbl.active ? 1 : 0.65};` }, [
        el('div', { style: 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;' }, [
          el('h3', { style: 'font-size: var(--text-xl); font-weight: 800; color: var(--color-brown);', text: `테이블 ${tbl.number}` }),
          el('span', { className: `badge ${tbl.active ? 'badge-ready' : 'badge-cancelled'}`, text: tbl.active ? '사용 중' : '비활성' })
        ]),
        el('p', { style: 'font-size: var(--text-sm); color: var(--color-text-muted);', text: `현재 세션 주문: ${sessOrders.length}건` }),
        el('p', { style: 'font-size: var(--text-body); font-weight: 700; margin: 6px 0;', text: `미결제 금액: ${formatKRW(unpaidSum)}` }),
        el('p', {
          style: 'font-size: var(--text-sm); color: var(--color-text-muted); margin-bottom: 12px;',
          text: boundDevices.length > 0 ? `연결 기기: ${boundDevices.map((d) => d.uid).join(', ')}` : '연결된 태블릿 없음'
        }),
        el('div', { style: 'display: flex; flex-wrap: wrap; gap: 8px;' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            disabled: !tbl.active,
            text: '주문 테스트 열기',
            onClick: async () => {
              try {
                await bindDeviceToTable(state.user.uid, tbl.id, true);
                window.open('./index.html', '_blank', 'noopener');
                showToast(`현재 PC 브라우저를 테이블 ${tbl.number}에 연결했습니다.`, 'success');
              } catch (e) {
                showToast(e.message, 'error');
              }
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            disabled: !tbl.active,
            text: '테이블 초기화',
            onClick: async () => {
              if (!window.confirm(`테이블 ${tbl.number} 세션을 종료하고 새 세션을 시작할까요?`)) return;
              try {
                await resetTableSession(tbl.id, state.user?.uid);
                showToast(`테이블 ${tbl.number} 초기화 완료`, 'success');
              } catch (e) {
                showToast(e.message, 'error', 4500);
              }
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            text: tbl.active ? '비활성화' : '다시 활성화',
            onClick: () => setTableActive(tbl.id, !tbl.active).catch((e) => showToast(e.message, 'error'))
          })
        ])
      ])
    );
  }
}

function renderAdminMenus() {
  clearNode(dom.adminMenuList);
  const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));

  const tbody = el('tbody');
  for (const menu of state.menus) {
    tbody.appendChild(
      el('tr', { style: menu.active ? '' : 'opacity: 0.55;' }, [
        el('td', { text: catMap[menu.categoryId] || menu.categoryId }),
        el('td', { style: 'font-weight: 700;', text: menu.name }),
        el('td', { className: 'price-num', text: formatKRW(menu.basePrice) }),
        el('td', {}, [
          el('button', {
            type: 'button',
            className: `btn btn-sm ${menu.soldOut ? 'btn-danger' : 'btn-secondary'}`,
            text: menu.soldOut ? '품절 (해제하기)' : '판매 중 (품절 전환)',
            onClick: () => toggleMenuSoldOut(menu.id, !menu.soldOut).catch((e) => showToast(e.message, 'error'))
          })
        ]),
        el('td', {}, [
          el('div', { style: 'display: flex; gap: 8px;' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              text: '수정',
              onClick: () => openMenuModal(menu)
            }),
            el('button', {
              type: 'button',
              className: 'btn btn-secondary btn-sm',
              text: menu.active ? '숨김' : '복원',
              onClick: () => setMenuActive(menu.id, !menu.active).catch((e) => showToast(e.message, 'error'))
            })
          ])
        ])
      ])
    );
  }

  dom.adminMenuList.appendChild(
    el('table', { className: 'data-table' }, [
      el('thead', {}, [
        el('tr', {}, [
          el('th', { text: '카테고리' }),
          el('th', { text: '메뉴명' }),
          el('th', { text: '가격' }),
          el('th', { text: '품절 상태' }),
          el('th', { text: '관리' })
        ])
      ]),
      tbody
    ])
  );
}

function openMenuModal(existingMenu = null) {
  openModal({
    title: existingMenu ? `메뉴 수정 — ${existingMenu.name}` : '새 메뉴 추가',
    renderBody: (container, close) => {
      const catSelect = el('select', { className: 'select' });
      for (const c of state.categories) {
        catSelect.appendChild(el('option', { value: c.id, text: c.name, selected: existingMenu?.categoryId === c.id }));
      }
      const nameInput = el('input', { className: 'input', type: 'text', value: existingMenu?.name || '', required: true });
      const priceInput = el('input', { className: 'input', type: 'number', min: '0', step: '100', value: existingMenu?.basePrice ?? 4500, required: true });
      const descInput = el('input', { className: 'input', type: 'text', value: existingMenu?.description || '' });
      const fileInput = el('input', { className: 'input', type: 'file', accept: 'image/jpeg,image/png,image/webp' });

      const form = el('form', {}, [
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: '카테고리' }), catSelect]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: '메뉴명' }), nameInput]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: '기본 가격 (원)' }), priceInput]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: '설명' }), descInput]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', text: '사진 업로드 (선택, 자동 40KiB 압축)' }), fileInput]),
        el('button', { type: 'submit', className: 'btn btn-primary', style: 'width: 100%;', text: '저장하기' })
      ]);

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await saveMenu(
            {
              id: existingMenu?.id,
              categoryId: catSelect.value,
              name: nameInput.value,
              basePrice: Number(priceInput.value),
              description: descInput.value,
              imageId: existingMenu?.imageId || null,
              soldOut: existingMenu?.soldOut || false,
              active: existingMenu?.active !== false,
              optionGroups: existingMenu?.optionGroups || []
            },
            fileInput.files?.[0] || null
          );
          showToast('메뉴가 저장되었습니다.', 'success');
          close();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      container.appendChild(form);
    }
  });
}

async function runReport() {
  const startDateKey = dom.reportStart.value;
  const endDateKey = dom.reportEnd.value;
  try {
    const report = await fetchSalesReport({ startDateKey, endDateKey });
    state.lastReport = report;
    renderReport(report);
  } catch (err) {
    showToast(err.message || '통계 조회 실패', 'error');
  }
}

function renderReport(report) {
  clearNode(dom.reportsKpi);
  const cards = [
    ['조회 주문 수', `${report.summary.orderCount}건`],
    ['총 결제액', formatKRW(report.summary.grossPaid)],
    ['환불액', formatKRW(report.summary.refundedAmount)],
    ['순매출', formatKRW(report.summary.netSales)]
  ];
  for (const [label, val] of cards) {
    dom.reportsKpi.appendChild(
      el('div', { className: 'card kpi-card' }, [
        el('div', { className: 'kpi-label', text: label }),
        el('div', { className: 'kpi-value price-num', text: val })
      ])
    );
  }

  clearNode(dom.reportsTopMenus);
  dom.reportsTopMenus.appendChild(el('h3', { style: 'font-size: var(--text-lg); font-weight: 800; margin-bottom: 8px;', text: '인기 메뉴 TOP 5 (결제 완료 기준)' }));
  if (report.topMenus.length === 0) {
    dom.reportsTopMenus.appendChild(el('p', { style: 'color: var(--color-text-muted);', text: '집계된 결제 완료 메뉴가 없습니다.' }));
  } else {
    const list = el('ol', { style: 'display: flex; flex-direction: column; gap: 6px;' });
    report.topMenus.slice(0, 5).forEach((m, i) => {
      list.appendChild(
        el('li', { style: 'display: flex; justify-content: space-between;' }, [
          el('span', { text: `${i + 1}. ${m.name} (${m.qty}개)` }),
          el('span', { className: 'price-num', text: formatKRW(m.revenue) })
        ])
      );
    });
    dom.reportsTopMenus.appendChild(list);
  }

  clearNode(dom.reportsOrdersTable);
  const tbody = el('tbody');
  for (const o of report.orders) {
    tbody.appendChild(
      el('tr', {}, [
        el('td', { text: o.id.slice(-6).toUpperCase() }),
        el('td', { text: o.tableNumber || o.tableId }),
        el('td', { text: formatKSTDateTime(o.createdAt) }),
        el('td', { text: formatOrderStatus(o.status) }),
        el('td', { text: formatPaymentStatus(o.paymentStatus) }),
        el('td', { className: 'price-num', text: formatKRW(o.totalAmount) })
      ])
    );
  }
  dom.reportsOrdersTable.appendChild(
    el('table', { className: 'data-table' }, [
      el('thead', {}, [
        el('tr', {}, [
          el('th', { text: '주문ID' }),
          el('th', { text: '테이블' }),
          el('th', { text: '일시(KST)' }),
          el('th', { text: '제조' }),
          el('th', { text: '결제' }),
          el('th', { text: '금액' })
        ])
      ]),
      tbody
    ])
  );
}

function bindEvents() {
  document.addEventListener('click', () => unlockAudio(), { once: true });

  dom.navButtons.forEach((btn) => {
    btn.addEventListener('click', () => setRoute(btn.dataset.route));
  });

  dom.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    dom.loginError.classList.add('hidden');
    try {
      await loginAdminWithEmail(dom.loginEmail.value, dom.loginPassword.value);
    } catch (err) {
      dom.loginError.textContent = err.message || '로그인에 실패했습니다.';
      dom.loginError.classList.remove('hidden');
    }
  });

  dom.btnGoogleLogin.addEventListener('click', async () => {
    dom.loginError.classList.add('hidden');
    try {
      await loginAdminWithGoogle();
    } catch (err) {
      dom.loginError.textContent = err.message || 'Google 로그인에 실패했습니다.';
      dom.loginError.classList.remove('hidden');
    }
  });

  dom.btnLogout.addEventListener('click', () => logoutAdmin());

  dom.btnTestChime.addEventListener('click', () => {
    unlockAudio();
    const ok = playNotificationChime();
    dom.soundStatusBadge.textContent = ok ? '알림음 활성' : '브라우저 음향 제한';
    showToast(ok ? '알림음이 재생되었습니다.' : '브라우저 설정으로 알림음이 제한되었습니다. 화면 알림으로 안내합니다.', ok ? 'success' : 'warning');
  });

  dom.btnAddTable.addEventListener('click', async () => {
    const num = window.prompt('새 테이블 번호를 입력하세요 (예: 11):');
    if (!num) return;
    try {
      await createTable(num, state.tables);
      showToast(`테이블 ${num}이(가) 추가되었습니다.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  dom.btnBindDevice.addEventListener('click', () => {
    openModal({
      title: '태블릿 기기 UID 연결',
      renderBody: (container, close) => {
        const uidInput = el('input', { className: 'input', type: 'text', placeholder: '예: demo_device_uid', required: true });
        const tblSelect = el('select', { className: 'select' });
        for (const t of state.tables.filter((x) => x.active)) {
          tblSelect.appendChild(el('option', { value: t.id, text: `테이블 ${t.number}` }));
        }
        const form = el('form', {}, [
          el('div', { className: 'field' }, [el('label', { className: 'field-label', text: '태블릿 기기 UID' }), uidInput]),
          el('div', { className: 'field' }, [el('label', { className: 'field-label', text: '연결할 테이블' }), tblSelect]),
          el('button', { type: 'submit', className: 'btn btn-primary', style: 'width: 100%;', text: '연결 저장' })
        ]);
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            await bindDeviceToTable(uidInput.value, tblSelect.value, true);
            showToast('태블릿 기기가 연결되었습니다.', 'success');
            close();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
        container.appendChild(form);
      }
    });
  });

  dom.btnSeedInitial.addEventListener('click', async () => {
    if (!window.confirm('초기 테이블 10개(01~10), 카테고리 4개, 메뉴 20종을 Firestore에 생성할까요?')) return;
    try {
      const seed = createInitialDemoDb();
      const { db, fsMod } = await getFirebaseClients();
      const batch = fsMod.writeBatch(db);
      const now = fsMod.serverTimestamp();

      batch.set(fsMod.doc(db, `stores/${STORE_ID}/settings/main`), seed.settings, { merge: true });
      for (const [id, { id: _cid, ...cat }] of Object.entries(seed.categories)) {
        batch.set(fsMod.doc(db, `stores/${STORE_ID}/categories/${id}`), cat, { merge: true });
      }
      for (const [id, { id: _mid, imageId: _img, ...menu }] of Object.entries(seed.menus)) {
        batch.set(fsMod.doc(db, `stores/${STORE_ID}/menus/${id}`), menu, { merge: true });
      }
      for (const [id, { id: _tid, ...tbl }] of Object.entries(seed.tables)) {
        batch.set(fsMod.doc(db, `stores/${STORE_ID}/tables/${id}`), { ...tbl, updatedAt: now }, { merge: true });
        batch.set(fsMod.doc(db, `stores/${STORE_ID}/tableNumbers/${tbl.number}`), { tableId: id }, { merge: true });
      }
      for (const [id, { id: _sid, ...sess }] of Object.entries(seed.sessions)) {
        batch.set(fsMod.doc(db, `stores/${STORE_ID}/sessions/${id}`), { ...sess, openedAt: now }, { merge: true });
      }
      await batch.commit();
      showToast('초기 데이터(테이블 10개 · 메뉴 20종)가 생성되었습니다!', 'success', 4500);
    } catch (err) {
      showToast(err.message || '초기 데이터 생성 실패', 'error', 5000);
    }
  });

  dom.btnAddMenu.addEventListener('click', () => openMenuModal(null));
  dom.btnRunReport.addEventListener('click', runReport);
  dom.btnExportCsv.addEventListener('click', () => {
    if (!state.lastReport || state.lastReport.orders.length === 0) {
      showToast('내보낼 주문 기록이 없습니다.', 'warning');
      return;
    }
    const { headers, rows } = buildReportCsvRows(state.lastReport.orders);
    downloadCsv(`cafeon-sales-${toKSTDateKey()}.csv`, headers, rows);
    showToast('CSV 파일 다운로드를 시작했습니다.', 'success');
  });

  dom.settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await saveSettings({
        name: dom.setName.value,
        openingTime: dom.setOpen.value,
        closingTime: dom.setClose.value,
        orderEnabled: dom.setOrderEnabled.checked,
        soundEnabled: dom.setSoundEnabled.checked
      });
      showToast('환경 설정이 저장되었습니다.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

function startSubscriptions() {
  stopSubscriptions();
  unsubs.push(
    subscribeSettings((settings) => {
      state.settings = settings;
      dom.adminStoreName.textContent = settings.name || '카페온 (CAFE ON)';
      dom.setName.value = settings.name || '';
      dom.setOpen.value = settings.openingTime || '09:00';
      dom.setClose.value = settings.closingTime || '22:00';
      dom.setOrderEnabled.checked = settings.orderEnabled !== false;
      dom.setSoundEnabled.checked = settings.soundEnabled !== false;
    }),
    subscribeTablesAdmin(({ tables, devices }) => {
      state.tables = tables;
      state.devices = devices;
      renderTables();
      renderOrders();
    }),
    subscribeCatalog(
      ({ categories, menus, images }) => {
        state.categories = categories;
        state.menus = menus;
        state.images = images;
        renderAdminMenus();
      },
      { includeInactive: true }
    ),
    subscribeOpenOrdersAdmin((orders) => {
      if (state.ordersInitialized) {
        const newOrders = orders.filter((o) => !state.knownOrderIds.has(o.id) && o.status === 'received');
        if (newOrders.length > 0) {
          showToast(`새 주문 ${newOrders.length}건이 도착했습니다!`, 'warning', 5000);
          if (state.settings?.soundEnabled !== false) {
            playNotificationChime();
          }
        }
      }
      state.knownOrderIds = new Set(orders.map((o) => o.id));
      state.ordersInitialized = true;
      state.orders = orders;
      renderOrders();
      renderTables();
    })
  );
}

function stopSubscriptions() {
  for (const fn of unsubs) fn();
  unsubs = [];
  state.ordersInitialized = false;
  state.knownOrderIds.clear();
}

function init() {
  if (IS_DEMO_MODE) {
    dom.modeBanner.classList.remove('hidden');
  }
  const today = toKSTDateKey();
  dom.reportStart.value = today;
  dom.reportEnd.value = today;

  bindEvents();

  const hash = window.location.hash.replace('#', '');
  if (['orders', 'tables', 'menu', 'reports', 'settings'].includes(hash)) {
    state.route = hash;
  }

  subscribeAdminAuth((user) => {
    if (!user || !user.isAdmin) {
      state.user = null;
      stopSubscriptions();
      dom.viewLogin.classList.remove('hidden');
      dom.adminShell.classList.add('hidden');
      if (user?.unauthorized) {
        dom.loginError.textContent = `등록된 관리자 계정이 아닙니다. Firestore의 stores/${STORE_ID}/admins/${user.uid} 문서(active: true)를 먼저 추가해 주세요.`;
        dom.loginError.classList.remove('hidden');
      }
      return;
    }
    state.user = user;
    dom.adminUserLabel.textContent = user.email || user.displayName || '관리자';
    dom.viewLogin.classList.add('hidden');
    dom.adminShell.classList.remove('hidden');
    setRoute(state.route);
    startSubscriptions();
  });
}

init();
