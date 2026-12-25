/* The preview storefront uses the same catalog and checkout controls as the store. */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cartIcon = '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 11H19l2-8H6"/><path d="M11 10.5h5m-2.5-2.5v5"/><circle cx="9" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/></svg>';
  const orderIcon = '<svg viewBox="0 0 24 24"><path d="M5.5 3.5h13v17l-2-1.5-2 1.5-2.5-1.5-2.5 1.5-2-1.5-2 1.5zM9 8h6m-6 4h6m-6 3.5h3"/></svg>';
  const variants = p => Array.isArray(p.variants) ? p.variants : [];
  const stock = p => variants(p).length ? variants(p).reduce((n,v) => n + v.stock, 0) : null;
  const stockLabel = p => {
    const n = stock(p);
    const label = n === null ? 'التوفر عند الطلب' : n === 0 ? 'نفد المخزون' : n <= 3 ? 'كمية محدودة' : 'متوفر';
    return '<span class="stock-label ' + (n === null ? '' : n ? 'available' : 'unavailable') + '">' + label + '</span>';
  };
  const swatch = v => {
    const hex = /^#[0-9a-f]{6}$/i.test(v.hex) ? v.hex : '#64748b';
    const rgb = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
    const ink = rgb[0]*.299 + rgb[1]*.587 + rgb[2]*.114 > 145 ? '#102033' : '#ffffff';
    return '<span class="preview-dot' + (v.stock ? '' : ' is-unavailable') +
      '" aria-hidden="true" style="--swatch:' + hex + ';--ink:' + ink + '"></span>';
  };
  const dots = p => variants(p).length ? '<div class="preview-swatches" aria-label="الألوان: ' +
    esc(variants(p).map(v => v.name + (v.stock ? '' : ' نفد')).join('، ')) + '">' +
    '<span class="swatch-caption"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1a2.5 2.5 0 0 0 1.5-4.5 1.5 1.5 0 0 1 1-2.5H18a3 3 0 0 0 3-3c0-4.5-4.1-8-9-8z"/><circle cx="8" cy="9" r="1"/><circle cx="13" cy="7" r="1"/><circle cx="17" cy="10" r="1"/></svg>الألوان</span>' +
    variants(p).map(v => '<span title="' + esc(v.name + (v.stock ? '' : ' · نفد')) + '">' + swatch(v) + '</span>').join('') + '</div>' : '';
  const image = p => esc(p.image || getProductFallbackImage(p));
  const findVariant = (p, name) => variants(p).find(v => v.name === name);
  let selected = '', inlineOrder = false;

  document.querySelector('header').insertAdjacentHTML('beforebegin', '<div class="preview-notice">نسخة تجريبية للتصميم · الطلبات هنا للاختبار فقط</div>');
  const nav = document.createElement('nav');
  nav.className = 'preview-mobile-nav';
  nav.setAttribute('aria-label', 'التنقل');
  nav.innerHTML = '<button data-nav="home"><svg viewBox="0 0 24 24"><path d="M3 10l9-7 9 7v11h-6v-7H9v7H3z"/></svg>الرئيسية</button>' +
    '<button data-nav="categories"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>التصنيفات</button>' +
    '<button data-nav="cart"><svg viewBox="0 0 24 24"><path d="M4 8h16l-2 13H6zM8 8V6a4 4 0 018 0v2"/></svg>السلة</button>';
  document.body.append(nav);
  nav.addEventListener('click', e => {
    const action = e.target.closest('[data-nav]')?.dataset.nav;
    if (action === 'home') window.scrollTo({top:0,behavior:'smooth'});
    if (action === 'categories') document.getElementById('products-section').scrollIntoView({behavior:'smooth'});
    if (action === 'cart') openCart();
  });

  renderProducts = function() {
    const tokens = normalizeText(searchQuery).split(/\s+/).filter(Boolean);
    const filtered = products.filter(p => (activeCategory === 'all' || p.category === activeCategory) &&
      tokens.every(t => normalizeText([p.name,p.spec,p.description,p.category].join(' ')).includes(t)));
    resultsCountEl.textContent = 'عرض ' + filtered.length + ' منتج';
    emptyStateEl.classList.toggle('hidden', filtered.length > 0);
    productsGridEl.innerHTML = filtered.map(p => {
      const category = categories.find(c => c.id === p.category)?.name || '';
      return '<article class="preview-card" tabindex="0" role="button" onclick="openProductModal(' + p.id + ')" onkeydown="if(event.target===this&&(event.key===\'Enter\'||event.key===\' \')){event.preventDefault();openProductModal(' + p.id + ')}">' +
        '<div class="preview-photo"><img src="' + image(p) + '" alt="' + esc(p.name) + '" loading="lazy"></div>' +
        '<div class="preview-category">' + esc(category) + '</div><h3>' + esc(p.name) + '</h3>' +
        '<div class="preview-price">' + formatPrice(p.price) + '</div>' + stockLabel(p) + dots(p) +
        '<div class="preview-actions"><button class="order-action" ' + (stock(p) === 0 ? 'disabled' : '') + ' onclick="event.stopPropagation();openQuickOrder(' + p.id + ')">طلب</button>' +
        '<button class="cart-action" aria-label="أضف للسلة" ' + (stock(p) === 0 ? 'disabled' : '') + ' onclick="event.stopPropagation();addToCartById(' + p.id + ')">' + cartIcon + '</button></div></article>';
    }).join('');
  };

  openProductModal = function(id) {
    const p = products.find(x => x.id === Number(id));
    if (!p) return;
    currentModalProduct = p;
    currentModalQty = 1;
    selected = variants(p).find(v => v.stock > 0)?.name || '';
    const category = categories.find(c => c.id === p.category)?.name || 'منتج';
    productModal.innerHTML = '<div class="detail-header"><span>' + esc(category) + '</span><button id="detailBack">رجوع</button></div>' +
      '<div class="detail-photo"><img src="' + image(p) + '" alt="' + esc(p.name) + '"></div>' +
      '<div class="detail-content"><h2>' + esc(p.name) + '</h2><div class="preview-price">' + formatPrice(p.price) + '</div>' + stockLabel(p) +
      (variants(p).length ? '<div class="detail-panel"><strong>اختر اللون</strong><div class="variant-options" id="variantOptions"></div></div>' : '') +
      '<div class="detail-actions"><button class="detail-action order-action" id="detailOrder">' + orderIcon + ' طلب</button>' +
      '<button class="detail-action cart-action" id="detailCart">' + cartIcon + ' أضف للسلة</button></div>' +
      '<div id="detailCheckoutSlot" hidden></div><section class="detail-panel"><h3>وصف المنتج</h3><p style="margin-top:8px;line-height:1.8">' + esc(p.description || p.spec) + '</p>' +
      '<ul style="margin-top:8px;padding-inline-start:20px;list-style:disc">' + (p.highlights || []).map(h => '<li>' + esc(h) + '</li>').join('') + '</ul></section></div>';
    document.getElementById('detailBack').onclick = () => { if (inlineOrder) restoreCheckout(); closeProductModal(); };
    document.getElementById('detailCart').onclick = () => { addToCartById(p.id,1,selected); closeProductModal(); };
    document.getElementById('detailOrder').onclick = () => startInlineOrder(p);
    const options = document.getElementById('variantOptions');
    if (options) {
      variants(p).forEach(v => {
        const b = document.createElement('button');
        b.type='button'; b.disabled=!v.stock; b.setAttribute('aria-pressed', String(v.name === selected));
        b.innerHTML=swatch(v) + '<span>' + esc(v.name) + (v.stock ? '' : ' · نفد') + '</span>';
        b.onclick=() => {
          selected=v.name;
          [...options.children].forEach(el => el.setAttribute('aria-pressed', String(el === b)));
          if (inlineOrder) { quickOrderItem.variant=selected; quickOrderItem.qty=1; updateCheckoutSummary(); }
        };
        options.append(b);
      });
    }
    document.getElementById('detailOrder').disabled = stock(p) === 0;
    document.getElementById('detailCart').disabled = stock(p) === 0;
    syncBodyScrollLock();
    productOverlay.classList.remove('hidden','opacity-0');
    productModal.classList.remove('scale-95');
    productOverlay.scrollTop=0;
  };

  function startInlineOrder(p) {
    if (stock(p) === 0) return;
    if (inlineOrder) { document.getElementById('detailCheckoutSlot').scrollIntoView({behavior:'smooth'}); return; }
    quickOrderItem = {id:p.id,name:p.name,price:p.price,qty:1,variant:selected};
    inlineOrder=true;
    const slot=document.getElementById('detailCheckoutSlot');
    slot.hidden=false; slot.append(checkoutModal);
    checkoutModal.classList.remove('scale-95');
    updateCheckoutSummary();
    slot.scrollIntoView({behavior:'smooth',block:'start'});
  }
  openQuickOrder = function(id) {
    const p=products.find(x => x.id === Number(id));
    if (!p || stock(p) === 0 || checkoutSubmitting) return;
    openProductModal(id); startInlineOrder(p);
  };
  function restoreCheckout() {
    if (!inlineOrder) return;
    checkoutOverlay.append(checkoutModal);
    checkoutModal.classList.add('scale-95');
    inlineOrder=false; quickOrderItem=null;
  }
  const originalCloseCheckout=closeCheckout;
  closeCheckout = function() {
    if (checkoutSubmitting) return;
    if (inlineOrder) { restoreCheckout(); closeProductModal(); return; }
    originalCloseCheckout();
  };
  checkoutModal.addEventListener('click', e => {
    if (inlineOrder && e.target.closest('#closeCheckoutBtn')) {
      e.stopImmediatePropagation(); closeCheckout();
    }
  }, true);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && inlineOrder) { e.stopImmediatePropagation(); closeCheckout(); }
  }, true);
  document.getElementById('quickQtyPlus').addEventListener('click', e => {
    if (!quickOrderItem) return;
    const p=products.find(x => x.id === quickOrderItem.id), v=p && findVariant(p,quickOrderItem.variant);
    if (v && quickOrderItem.qty >= v.stock) { e.stopImmediatePropagation(); showToast('الكمية غير متوفرة'); }
  }, true);

  addToCartById = function(id, qty=1, variant='') {
    const p=products.find(x => x.id === Number(id));
    if (!p) return;
    if (variants(p).length && !variant) { openProductModal(id); return; }
    const v=findVariant(p,variant);
    if (variants(p).length && (!v || !v.stock)) { showToast('اختر لونًا متوفرًا'); return; }
    const existing=cart.find(i => i.id === p.id && (i.variant || '') === variant);
    const limit=Math.min(99,v ? v.stock : 99), total=(existing?.qty || 0) + Math.max(1,Number(qty)||1);
    if (total > limit) { showToast('الكمية غير متوفرة'); return; }
    if (existing) existing.qty=total;
    else cart.push({id:p.id,name:p.name,price:p.price,image:p.image || getProductFallbackImage(p),qty:total,variant});
    updateCartUI(); showToast('تمت الإضافة إلى السلة');
  };
  loadSavedCart = function() {
    try {
      const saved=JSON.parse(localStorage.getItem('coretech-cart') || '[]');
      if (!Array.isArray(saved)) return [];
      return saved.flatMap(i => {
        const p=products.find(x => x.id === Number(i.id)); if (!p) return [];
        const v=findVariant(p,i.variant || '');
        if (variants(p).length && (!v || !v.stock)) return [];
        return [{id:p.id,name:p.name,price:p.price,image:p.image || getProductFallbackImage(p),variant:v?.name || '',qty:Math.min(v?.stock || 99,Math.max(1,parseInt(i.qty,10)||1))}];
      });
    } catch { return []; }
  };
  updateCartUI = function() {
    cartCountBadge.textContent=cart.reduce((n,i) => n+i.qty,0);
    saveCart();
    cartItemsContainer.innerHTML=cart.length ? cart.map((i,index) =>
      '<div class="detail-panel" style="display:flex;gap:10px;align-items:center"><img style="width:50px;height:50px;object-fit:cover;border-radius:10px" src="' + esc(i.image) + '" alt="">' +
      '<div style="flex:1;min-width:0"><strong>' + esc(i.name) + '</strong><div>' + esc(i.variant || '') + ' · ' + formatPrice(i.price*i.qty) + '</div></div>' +
      '<div style="display:flex;align-items:center;gap:5px"><button data-cart-index="' + index + '" data-delta="-1" aria-label="تقليل">−</button><span>' + i.qty + '</span><button data-cart-index="' + index + '" data-delta="1" aria-label="زيادة">+</button><button data-cart-index="' + index + '" data-delta="0" aria-label="حذف">×</button></div></div>'
    ).join('') : '<p style="text-align:center;padding:32px">سلة المشتريات فارغة</p>';
    cartTotalPriceEl.textContent=formatPrice(getCartSubtotal());
    updateCheckoutSummary();
  };
  cartItemsContainer.addEventListener('click', e => {
    const b=e.target.closest('[data-cart-index]'); if (!b) return;
    const index=Number(b.dataset.cartIndex), delta=Number(b.dataset.delta), item=cart[index]; if (!item) return;
    if (!delta || item.qty + delta <= 0) cart.splice(index,1);
    else {
      const p=products.find(x => x.id === item.id), v=p && findVariant(p,item.variant);
      if (item.qty + delta > Math.min(99,v?.stock ?? 99)) { showToast('الكمية غير متوفرة'); return; }
      item.qty+=delta;
    }
    updateCartUI();
  });
  renderProducts();
})();
