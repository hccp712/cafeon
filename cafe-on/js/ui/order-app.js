import { IS_DEMO_MODE } from '../config/firebase-config.js';
import { ensureDeviceAuth } from '../services/auth-service.js';
import { subscribeDeviceBinding } from '../services/table-service.js';
import { subscribeSettings } from '../services/settings-service.js';
import { subscribeCatalog, resolveMenuImageSrc, DEFAULT_MENU_IMAGE } from '../services/menu-service.js';
import { placeOrder, subscribeSessionOrders } from '../services/order-service.js';
import { CartStore } from '../state/cart-store.js';
import { el, clearNode, showToast, openModal } from './dom-helpers.js';
import {
  formatKRW,
  formatKSTTime,
  formatOrderStatus,
  formatPaymentStatus,
  formatOptionsText
} from '../utils/format.js';
import { checkBusinessHours, MAX_QTY_PER_LINE, validateMenuOptions } from '../utils/validators.js';

const cart = new CartStore();

const state = {
  view: 'menu',
  deviceUid: null,
  bound: false,
  table: null,
  session: null,
  settings: null,
  categories: [],
  menus: [],
  images: {},
  selectedCategoryId: 'all',
  orders: [],
  submittingOrder: false,
  pendingOrderId: null
};

let unsubOrders = () => {};

const dom = {
  modeBanner: document.getElementById('mode-banner'),
  storeLogo: document.getElementById('store-logo'),
  storeName: document.getElementById('store-name'),
  storeHours: document.getElementById('store-hours'),
  tableBadge: document.getElementById('table-badge'),
  navCartCount: document.getElementById('nav-cart-count'),
  tabButtons: Array.from(document.querySelectorAll('.tab-btn')),
  viewUnbound: document.getElementById('view-unbound'),
  unboundDeviceUid: document.getElementById('unbound-device-uid'),
  viewMenu: document.getElementById('view-menu'),
  orderClosedNotice: document.getElementById('order-closed-notice'),
  orderClosedReason: document.getElementById('order-closed-reason'),
  categoryBar: document.getElementById('category-bar'),
  menuGrid: document.getElementById('menu-grid'),
  viewCart: document.getElementById('view-cart'),
  cartList: document.getElementById('cart-list'),
  cartSummary: document.getElementById('cart-summary'),
  cartTotalAmount: document.getElementById('cart-total-amount'),
  btnBackToMenu: document.getElementById('btn-back-to-menu'),
  btnSubmitOrder: document.getElementById('btn-submit-order'),
  viewStatus: document.getElementById('view-status'),
  statusList: document.getElementById('status-list'),
  btnAddMoreOrder: document.getElementById('btn-add-more-order'),
  stickyCartBar: document.getElementById('sticky-cart-bar'),
  stickyCartSummary: document.getElementById('sticky-cart-summary'),
  btnStickyOpenCart: document.getElementById('btn-sticky-open-cart')
};

function canAcceptOrders() {
  if (!state.bound || !state.settings) return { ok: false, reason: '매장 설정을 불러오는 중입니다.' };
  if (!state.settings.orderEnabled) {
    return { ok: false, reason: '현재 카운터에서 신규 주문을 일시 중지했습니다.' };
  }
  const hours = checkBusinessHours(state.settings.openingTime, state.settings.closingTime);
  if (hours.valid && !hours.isOpen) {
    return {
      ok: false,
      reason: `현재 영업시간(${state.settings.openingTime}~${state.settings.closingTime})이 아닙니다.`
    };
  }
  return { ok: true };
}

function setView(nextView) {
  const allowed = ['menu', 'cart', 'status'];
  state.view = allowed.includes(nextView) ? nextView : 'menu';
  if (window.location.hash !== `#${state.view}`) {
    history.replaceState(null, '', `#${state.view}`);
  }
  dom.tabButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });
  renderAll();
}

function renderHeader() {
  if (state.settings) {
    dom.storeName.textContent = state.settings.name || '카페온 (CAFE ON)';
    dom.storeHours.textContent = `영업시간 ${state.settings.openingTime} ~ ${state.settings.closingTime}`;
    const logoImg = state.settings.logoImageId && state.images[state.settings.logoImageId]?.dataBase64;
    dom.storeLogo.src = logoImg || DEFAULT_MENU_IMAGE;
  }
  if (state.bound && state.table) {
    dom.tableBadge.textContent = `테이블 ${state.table.number}`;
  } else {
    dom.tableBadge.textContent = '미연결 기기';
  }
}

function renderCategories() {
  clearNode(dom.categoryBar);
  const allBtn = el('button', {
    type: 'button',
    className: `category-pill ${state.selectedCategoryId === 'all' ? 'active' : ''}`,
    text: '전체',
    onClick: () => {
      state.selectedCategoryId = 'all';
      renderCategories();
      renderMenus();
    }
  });
  dom.categoryBar.appendChild(allBtn);

  for (const cat of state.categories) {
    dom.categoryBar.appendChild(
      el('button', {
        type: 'button',
        className: `category-pill ${state.selectedCategoryId === cat.id ? 'active' : ''}`,
        text: cat.name,
        onClick: () => {
          state.selectedCategoryId = cat.id;
          renderCategories();
          renderMenus();
        }
      })
    );
  }
}

function renderMenus() {
  clearNode(dom.menuGrid);
  const orderGate = canAcceptOrders();
  if (!orderGate.ok) {
    dom.orderClosedNotice.classList.remove('hidden');
    dom.orderClosedReason.textContent = orderGate.reason;
  } else {
    dom.orderClosedNotice.classList.add('hidden');
  }

  const list = state.menus.filter(
    (m) => state.selectedCategoryId === 'all' || m.categoryId === state.selectedCategoryId
  );

  if (list.length === 0) {
    dom.menuGrid.appendChild(
      el('div', { className: 'state-box', style: 'grid-column: 1 / -1;' }, [
        el('h3', { text: '표시할 메뉴가 없습니다' }),
        el('p', { text: '다른 카테고리를 선택해 주세요.' })
      ])
    );
    return;
  }

  for (const menu of list) {
    const imgSrc = resolveMenuImageSrc(menu, state.images);
    const imgEl = el('img', {
      className: 'menu-thumb',
      src: imgSrc,
      alt: `${menu.name} 사진`,
      loading: 'lazy',
      onError: () => {
        if (!imgEl.src.endsWith('default-menu.svg')) imgEl.src = DEFAULT_MENU_IMAGE;
      }
    });

    const thumbWrap = el('div', { className: 'menu-thumb-wrap' }, [
      imgEl,
      menu.soldOut ? el('div', { className: 'sold-out-overlay', text: '품절' }) : null
    ]);

    const addBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary btn-sm',
      disabled: menu.soldOut || !orderGate.ok,
      text: menu.soldOut ? '품절' : '담기',
      onClick: () => openOptionModal(menu)
    });

    const card = el(
      'article',
      { className: `card menu-card ${menu.soldOut ? 'sold-out' : ''}` },
      [
        thumbWrap,
        el('div', { className: 'menu-info' }, [
          el('h3', { className: 'menu-name', text: menu.name }),
          el('p', { className: 'menu-desc', text: menu.description || '' }),
          el('div', { className: 'menu-footer' }, [
            el('span', { className: 'menu-price price-num', text: formatKRW(menu.basePrice) }),
            addBtn
          ])
        ])
      ]
    );
    dom.menuGrid.appendChild(card);
  }
}

function openOptionModal(menu) {
  const selected = {};
  for (const group of menu.optionGroups || []) {
    if (group.required && group.choices?.length > 0) {
      const first = group.choices[0];
      selected[group.id] = {
        groupName: group.name,
        choiceId: first.id,
        choiceName: first.name,
        extraPrice: first.extraPrice || 0
      };
    }
  }
  let qty = 1;

  openModal({
    title: menu.name,
    renderBody: (container, close) => {
      const pricePreview = el('span', { className: 'price-num', style: 'font-size: var(--text-xl); color: var(--color-brown);' });
      const qtySpan = el('span', { className: 'qty-value', text: String(qty) });

      const updatePreview = () => {
        const check = validateMenuOptions(menu.optionGroups || [], selected);
        const unit = menu.basePrice + (check.valid ? check.optionExtra : 0);
        pricePreview.textContent = formatKRW(unit * qty);
      };

      if (menu.description) {
        container.appendChild(el('p', { style: 'color: var(--color-text-muted); margin-bottom: var(--space-4);', text: menu.description }));
      }

      for (const group of menu.optionGroups || []) {
        const choicesWrap = el('div', { className: 'option-choices' });
        const renderChoices = () => {
          clearNode(choicesWrap);
          for (const ch of group.choices || []) {
            const isSel = selected[group.id]?.choiceId === ch.id;
            choicesWrap.appendChild(
              el(
                'button',
                {
                  type: 'button',
                  className: `option-choice-btn ${isSel ? 'selected' : ''}`,
                  onClick: () => {
                    if (isSel && !group.required) {
                      delete selected[group.id];
                    } else {
                      selected[group.id] = {
                        groupName: group.name,
                        choiceId: ch.id,
                        choiceName: ch.name,
                        extraPrice: ch.extraPrice || 0
                      };
                    }
                    renderChoices();
                    updatePreview();
                  }
                },
                [
                  el('span', { text: ch.name }),
                  el('span', {
                    className: 'price-num',
                    text: ch.extraPrice > 0 ? `+${formatKRW(ch.extraPrice)}` : '0원'
                  })
                ]
              )
            );
          }
        };
        renderChoices();

        container.appendChild(
          el('div', { className: 'option-group' }, [
            el('div', { className: 'option-group-title' }, [
              el('span', { text: group.name }),
              el('span', {
                className: `badge ${group.required ? 'badge-received' : 'badge-neutral'}`,
                text: group.required ? '필수' : '선택'
              })
            ]),
            choicesWrap
          ])
        );
      }

      const qtyRow = el('div', {
        style: 'display: flex; justify-content: space-between; align-items: center; margin: var(--space-4) 0;'
      }, [
        el('strong', { style: 'font-size: var(--text-lg);', text: '수량' }),
        el('div', { className: 'qty-stepper' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-icon',
            'aria-label': '수량 감소',
            text: '−',
            onClick: () => {
              if (qty > 1) {
                qty -= 1;
                qtySpan.textContent = String(qty);
                updatePreview();
              }
            }
          }),
          qtySpan,
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-icon',
            'aria-label': '수량 증가',
            text: '+',
            onClick: () => {
              if (qty < MAX_QTY_PER_LINE) {
                qty += 1;
                qtySpan.textContent = String(qty);
                updatePreview();
              }
            }
          })
        ])
      ]);

      updatePreview();

      container.appendChild(qtyRow);
      container.appendChild(
        el('div', { style: 'display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);' }, [
          el('strong', { style: 'font-size: var(--text-lg);', text: '합계 금액' }),
          pricePreview
        ])
      );
      container.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          style: 'width: 100%;',
          text: '장바구니에 담기',
          onClick: () => {
            const res = cart.addItem(menu, selected, qty);
            if (!res.ok) {
              showToast(res.error, 'error');
              return;
            }
            state.pendingOrderId = null;
            showToast(`${menu.name} ${qty}개를 장바구니에 담았습니다.`, 'success');
            close();
          }
        })
      );
    }
  });
}

function renderCart(cartState = cart.getState()) {
  dom.navCartCount.textContent = `(${cartState.totalCount})`;

  if (state.bound && state.view === 'menu' && cartState.totalCount > 0) {
    dom.stickyCartBar.classList.remove('hidden');
    dom.stickyCartSummary.textContent = `${cartState.totalCount}개 · ${formatKRW(cartState.totalAmount)}`;
  } else {
    dom.stickyCartBar.classList.add('hidden');
  }

  clearNode(dom.cartList);
  if (cartState.items.length === 0) {
    dom.cartSummary.classList.add('hidden');
    dom.cartList.appendChild(
      el('div', { className: 'state-box' }, [
        el('h3', { text: '장바구니가 비어 있습니다' }),
        el('p', { style: 'margin-bottom: var(--space-4);', text: '메뉴 화면에서 원하시는 음료나 디저트를 담아 주세요.' }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: '메뉴 보러 가기',
          onClick: () => setView('menu')
        })
      ])
    );
    return;
  }

  dom.cartSummary.classList.remove('hidden');
  dom.cartTotalAmount.textContent = formatKRW(cartState.totalAmount);

  for (const item of cartState.items) {
    dom.cartList.appendChild(
      el('div', { className: 'cart-item' }, [
        el('div', { style: 'flex: 1; min-width: 200px;' }, [
          el('div', { style: 'font-size: var(--text-lg); font-weight: 800;', text: item.nameSnapshot }),
          el('div', { style: 'font-size: var(--text-sm); color: var(--color-text-muted);', text: formatOptionsText(item.optionSnapshot) }),
          el('div', { className: 'price-num', style: 'color: var(--color-brown); margin-top: 4px;', text: formatKRW(item.lineTotal) })
        ]),
        el('div', { className: 'qty-stepper' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-icon',
            'aria-label': `${item.nameSnapshot} 수량 감소`,
            text: '−',
            onClick: () => {
              state.pendingOrderId = null;
              cart.updateQuantity(item.lineId, -1);
            }
          }),
          el('span', { className: 'qty-value', text: String(item.quantity) }),
          el('button', {
            type: 'button',
            className: 'btn btn-secondary btn-icon',
            'aria-label': `${item.nameSnapshot} 수량 증가`,
            text: '+',
            onClick: () => {
              state.pendingOrderId = null;
              cart.updateQuantity(item.lineId, 1);
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            text: '삭제',
            onClick: () => {
              state.pendingOrderId = null;
              cart.removeItem(item.lineId);
            }
          })
        ])
      ])
    );
  }
}

function renderStatus() {
  clearNode(dom.statusList);
  if (state.orders.length === 0) {
    dom.statusList.appendChild(
      el('div', { className: 'state-box' }, [
        el('h3', { text: '아직 주문 내역이 없습니다' }),
        el('p', { text: '메뉴를 담아 첫 주문을 전송해 보세요.' })
      ])
    );
    return;
  }

  for (const order of state.orders) {
    const itemsList = el('ul', { style: 'display: flex; flex-direction: column; gap: 6px; margin-bottom: var(--space-3);' });
    for (const item of order.items || []) {
      itemsList.appendChild(
        el('li', { style: 'display: flex; justify-content: space-between; gap: 8px;' }, [
          el('span', {
            text: `${item.nameSnapshot} (${formatOptionsText(item.optionSnapshot)}) × ${item.quantity}`
          }),
          el('span', { className: 'price-num', text: formatKRW(item.lineTotal) })
        ])
      );
    }

    const card = el('article', { className: 'card order-card' }, [
      el('div', { className: 'order-card-header' }, [
        el('div', {}, [
          el('strong', { style: 'font-size: var(--text-lg);', text: `주문 ${order.id.slice(-6).toUpperCase()}` }),
          el('span', {
            style: 'margin-left: 10px; font-size: var(--text-sm); color: var(--color-text-muted);',
            text: formatKSTTime(order.createdAt)
          })
        ]),
        el('div', { style: 'display: flex; gap: 8px; flex-wrap: wrap;' }, [
          el('span', { className: `badge badge-${order.status}`, text: formatOrderStatus(order.status) }),
          el('span', { className: `badge badge-${order.paymentStatus}`, text: formatPaymentStatus(order.paymentStatus) })
        ])
      ]),
      itemsList,
      order.cancelReason
        ? el('p', { style: 'color: #B91C1C; font-weight: 700; margin-bottom: 8px;', text: `취소 사유: ${order.cancelReason}` })
        : null,
      el('div', { style: 'display: flex; justify-content: space-between; align-items: center; padding-top: 8px; border-top: 1px solid var(--color-beige);' }, [
        el('span', { style: 'font-weight: 700;', text: '주문 합계' }),
        el('span', { className: 'price-num', style: 'font-size: var(--text-xl); color: var(--color-brown);', text: formatKRW(order.totalAmount) })
      ])
    ]);
    dom.statusList.appendChild(card);
  }
}

function renderAll() {
  renderHeader();
  if (!state.bound) {
    dom.viewUnbound.classList.remove('hidden');
    dom.unboundDeviceUid.textContent = state.deviceUid || '-';
    dom.viewMenu.classList.add('hidden');
    dom.viewCart.classList.add('hidden');
    dom.viewStatus.classList.add('hidden');
    dom.stickyCartBar.classList.add('hidden');
    return;
  }
  dom.viewUnbound.classList.add('hidden');
  dom.viewMenu.classList.toggle('hidden', state.view !== 'menu');
  dom.viewCart.classList.toggle('hidden', state.view !== 'cart');
  dom.viewStatus.classList.toggle('hidden', state.view !== 'status');

  renderCategories();
  renderMenus();
  renderCart();
  renderStatus();
}

async function handleSubmitOrder() {
  if (state.submittingOrder) return;
  const gate = canAcceptOrders();
  if (!gate.ok) {
    showToast(gate.reason, 'error');
    return;
  }
  const cartState = cart.getState();
  if (cartState.items.length === 0) {
    showToast('장바구니가 비어 있습니다.', 'error');
    return;
  }

  state.submittingOrder = true;
  dom.btnSubmitOrder.disabled = true;
  dom.btnSubmitOrder.textContent = '주문 전송 중...';

  if (!state.pendingOrderId) {
    state.pendingOrderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  }

  try {
    const menusMap = Object.fromEntries(state.menus.map((m) => [m.id, m]));
    await placeOrder({
      orderId: state.pendingOrderId,
      sessionId: state.session.id,
      tableId: state.table.id,
      deviceUid: state.deviceUid,
      cartItems: cartState.items,
      menusMap
    });
    cart.clear();
    state.pendingOrderId = null;
    showToast('주문이 카운터로 전송되었습니다!', 'success');
    setView('status');
  } catch (err) {
    showToast(err.message || '주문 전송에 실패했습니다. 다시 시도해 주세요.', 'error', 5000);
  } finally {
    state.submittingOrder = false;
    dom.btnSubmitOrder.disabled = false;
    dom.btnSubmitOrder.textContent = '주문 확정하기';
  }
}

async function init() {
  if (IS_DEMO_MODE) {
    dom.modeBanner.classList.remove('hidden');
  }

  dom.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });
  dom.btnBackToMenu.addEventListener('click', () => setView('menu'));
  dom.btnStickyOpenCart.addEventListener('click', () => setView('cart'));
  dom.btnAddMoreOrder.addEventListener('click', () => setView('menu'));
  dom.btnSubmitOrder.addEventListener('click', handleSubmitOrder);

  cart.subscribe((cartState) => renderCart(cartState));

  const hash = window.location.hash.replace('#', '');
  if (['menu', 'cart', 'status'].includes(hash)) state.view = hash;

  const user = await ensureDeviceAuth();
  state.deviceUid = user.uid;

  subscribeSettings((settings) => {
    state.settings = settings;
    renderAll();
  });

  subscribeCatalog(({ categories, menus, images }) => {
    state.categories = categories;
    state.menus = menus;
    state.images = images;
    renderAll();
  });

  subscribeDeviceBinding(user.uid, (binding) => {
    const prevSid = state.session?.id;
    state.bound = binding.bound;
    state.table = binding.table;
    state.session = binding.session;

    if (prevSid && prevSid !== binding.session?.id) {
      cart.clearSessionStorage(prevSid);
    }
    cart.setSession(binding.session?.id || null);

    if (prevSid !== binding.session?.id) {
      unsubOrders();
      unsubOrders = subscribeSessionOrders(binding.session?.id || null, (orders) => {
        state.orders = orders;
        renderStatus();
      });
    }
    renderAll();
  });
}

init().catch((err) => {
  showToast(err.message || '초기화 중 오류가 발생했습니다.', 'error', 6000);
});
