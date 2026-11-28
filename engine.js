/* Pointer and keyboard input share the same order operations. */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const bowl = $('#bowl');
  const compartment = $('#sideSpot');
  const itemSelector = '[data-kind][data-item], [data-kind][data-id]';
  const money = cents => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(cents / 100);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const blank = () => ({ base: null, piles: [], strokes: [], side: null, garnish: 'sesame', topped: false, delivery: false });
  let order = blank();
  const history = [];
  const items = new Map();
  let nextKey = 1;
  let gesture = null;
  let activePointer = null;
  let ghostFrame = 0;
  let totalFrame = 0;
  let displayedCents = 0;
  let toastTimer, receiptTimer, releaseTimer;
  let finishDialog, checkoutDialog, confirmationDialog;
  let previousStep;
  const stages = ['base', 'protein', 'topping', 'sauce', 'side'];
  const garnishNames = { sesame: 'Sementes de sésamo', onion: 'Cebola frita' };
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const remember = () => {
    history.push(structuredClone(order));
    if (history.length > 80) history.shift();
  };
  const snapshotItem = button => {
    const data = button.dataset;
    const id = data.item || data.id;
    const key = data.kind + ':' + id;
    const item = {
      key, id, kind: data.kind, name: data.name || button.getAttribute('aria-label') || id,
      price: Math.round((Number(String(data.price || 0).replace(',', '.')) || 0) * 100),
      photo: data.portion || (data.kind === 'side' ? $('img', button)?.getAttribute('src') : ''),
      color: data.color || '#9d4d28'
    };
    items.set(key, item);
    return item;
  };
  function catalog() { $$(itemSelector).forEach(snapshotItem); }
  function notify(message) {
    const toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('visible', 'show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('visible', 'show'), 2600);
  }
  function units() {
    return [order.base, ...order.piles.map(p => p.key), ...new Set(order.strokes.map(s => s.key)), order.side].filter(Boolean);
  }
  function total() {
    return units().reduce((sum, key) => sum + items.get(key).price, order.delivery ? 400 : 0);
  }
  function animateTotal() {
    cancelAnimationFrame(totalFrame);
    const node = $('#total');
    if (!node) return;
    const to = total(), from = displayedCents, start = performance.now();
    const tick = now => {
      const progress = reduced() ? 1 : Math.min(1, (now - start) / 360);
      displayedCents = Math.round(from + (to - from) * (1 - (1 - progress) ** 3));
      node.textContent = money(displayedCents);
      if (progress < 1) totalFrame = requestAnimationFrame(tick);
    };
    totalFrame = requestAnimationFrame(tick);
  }

  const food = element('div', 'food-surface');
  const ground = element('div', 'base-layer');
  const piles = element('div', 'pile-layer');
  const sauce = element('canvas', 'sauce-layer');
  const garnish = element('div', 'garnish-layer');
  sauce.width = sauce.height = 600;
  food.append(ground, piles, sauce, garnish);
  bowl.append(food);
  bowl.tabIndex = 0;
  bowl.setAttribute('role', 'button');
  bowl.setAttribute('aria-label', 'Colocar o ingrediente no bowl');
  compartment.tabIndex = 0;
  compartment.setAttribute('role', 'button');
  compartment.setAttribute('aria-label', 'Colocar o acompanhamento na caixa');
  const brush = sauce.getContext('2d');

  function drawSauces() {
    const size = sauce.width;
    brush.clearRect(0, 0, size, size);
    const strokes = gesture?.points?.length ? [...order.strokes, { key: gesture.item.key, points: gesture.points }] : order.strokes;
    for (const {key, points} of strokes) {
      if (points.length < 2) continue;
      brush.lineCap = brush.lineJoin = 'round';
      // Paths are normalized to the inner circular surface. A null splits paths after a boundary crossing.
      for (const [width, color, offset] of [[.030, '#4a271e80', .004], [.024, items.get(key).color, 0], [.005, '#fff6d588', -.005]]) {
        brush.beginPath();
        let fresh = true;
        for (const point of points) {
          if (!point) { fresh = true; continue; }
          const x = (point.x + offset) * size, y = (point.y + offset) * size;
          if (fresh) brush.moveTo(x, y);
          else brush.lineTo(x, y);
          fresh = false;
        }
        brush.lineWidth = width * size;
        brush.strokeStyle = color;
        brush.stroke();
      }
    }
  }
  function renderPiles() {
    const keys = new Set(order.piles.map(p => String(p.uid)));
    for (const node of piles.children) if (!keys.has(node.dataset.uid)) node.classList.add('absent');
    $$('.absent', piles).forEach(node => node.remove());
    for (const pile of order.piles) {
      if (piles.querySelector('[data-uid="' + pile.uid + '"]')) continue;
      const item = items.get(pile.key);
      const node = element('button', 'food-portion');
      node.type = 'button';
      node.dataset.uid = pile.uid;
      node.title = 'Retirar ' + item.name;
      node.setAttribute('aria-label', node.title);
      node.style.left = pile.x * 100 + '%';
      node.style.top = pile.y * 100 + '%';
      node.style.zIndex = Math.round(pile.y * 100);
      node.style.setProperty('--twist', ((pile.uid * 13) % 29 - 14) + 'deg');
      const img = element('img');
      img.src = item.photo;
      img.alt = '';
      img.draggable = false;
      node.append(img);
      piles.append(node);
    }
  }
  function renderSide() {
    const current = $('.side-in-box', compartment);
    if (current?.dataset.key === order.side) return;
    current?.remove();
    compartment.classList.toggle('has-side', Boolean(order.side));
    if (!order.side) return;
    const item = items.get(order.side);
    const img = element('img', 'side-in-box');
    img.src = item.photo;
    img.alt = item.name;
    img.dataset.key = item.key;
    img.draggable = false;
    compartment.append(img);
  }
  function renderGarnish() {
    if (!order.topped) { garnish.replaceChildren(); return; }
    if (garnish.childElementCount) return;
    for (let i = 0; i < 90; i++) {
      const piece = element('i');
      const a = i * 2.39996323;
      const r = Math.sqrt((i + .5) / 90) * .46;
      piece.style.setProperty('--x', (50 + Math.cos(a) * r * 100) + '%');
      piece.style.setProperty('--y', (50 + Math.sin(a) * r * 100) + '%');
      piece.style.setProperty('--angle', (i * 91 % 360) + 'deg');
      piece.style.setProperty('--delay', (i % 23) * 18 + 'ms');
      if (order.garnish === 'onion') piece.className = 'onion';
      garnish.append(piece);
    }
  }
  function currentStage() {
    const has = kind => order.piles.some(p => items.get(p.key).kind === kind);
    if (!order.base) return 'base';
    if (!has('protein')) return 'protein';
    if (!has('topping')) return 'topping';
    if (!order.strokes.length) return 'sauce';
    return 'side';
  }
  function repaint() {
    const garnishChoice = $('#garnish');
    if (garnishChoice) garnishChoice.value = order.garnish;
    const base = items.get(order.base);
    if (ground.dataset.key !== (base?.key || '')) {
      ground.dataset.key = base?.key || '';
      ground.style.backgroundImage = base ? 'url("' + base.photo + '")' : '';
    }
    bowl.classList.toggle('has-base', Boolean(base));
    renderPiles();
    renderSide();
    drawSauces();
    renderGarnish();
    animateTotal();
    const selected = units();
    const stage = currentStage();
    for (const button of $$(itemSelector)) {
      const key = snapshotItem(button).key;
      const count = selected.filter(it => it === key).length;
      button.classList.toggle('used', count > 0);
      button.dataset.count = count;
    }
    $$('[data-step]').forEach(node => {
      const kind = node.dataset.step;
      const complete = selected.some(key => items.get(key).kind === kind);
      node.classList.toggle('done', complete);
      node.classList.toggle('current', kind === stage);
      if (kind === stage) node.setAttribute('aria-current', 'step');
      else node.removeAttribute('aria-current');
    });
    const finish = $('#finish'), undo = $('#undo');
    if (finish) finish.disabled = !order.base || !order.piles.length || order.topped;
    if (undo) undo.disabled = !history.length;
    document.body.classList.toggle('bowl-finished', order.topped);
    if (stage !== previousStep) {
      previousStep = stage;
      window.dispatchEvent(new CustomEvent('builder:step', {detail: stage}));
    }
  }
  function saveGarnish(value) {
    if (value in garnishNames && value !== order.garnish) {
      remember(); order.garnish = value; repaint();
    }
  }
  function localPoint(clientX, clientY) {
    const rect = food.getBoundingClientRect();
    return {x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height};
  }
  const inside = p => Math.hypot(p.x - .5, p.y - .5) <= .50;
  function constrain(point, max = .32) {
    const dx = point.x - .5, dy = point.y - .5;
    const radius = Math.hypot(dx, dy);
    if (radius <= max) return point;
    return {x: .5 + dx / radius * max, y: .5 + dy / radius * max};
  }
  function positionPile(point) {
    const intended = constrain(point);
    function score(p) {
      return Math.min(.28, ...order.piles.map(existing => Math.hypot(p.x - existing.x, p.y - existing.y))) -
        .55 * Math.hypot(p.x - intended.x, p.y - intended.y);
    }
    let best = intended, bestScore = score(intended);
    for (let i = 0; i < 48; i++) {
      const angle = i * 2.39996323;
      const radius = Math.sqrt((i + 1) / 48) * .27;
      const p = constrain({x: intended.x + Math.cos(angle) * radius, y: intended.y + Math.sin(angle) * radius});
      const s = score(p);
      if (s > bestScore) { best = p; bestScore = s; }
    }
    return best;
  }
  function sprinklePath() {
    return Array.from({length: 55}, (_, i) => {
      const y = .22 + i / 54 * .56;
      return {x: .5 + Math.sin(i / 54 * Math.PI * 4) * .25, y};
    });
  }
  function apply(item, point, points) {
    if (item.kind !== 'base' && !order.base) { notify('Começa por escolher uma base.'); return false; }
    if (item.kind === 'base' && order.base === item.key) { notify('Esta base já está no bowl.'); return false; }
    if (item.kind === 'side' && order.side === item.key) { notify('Este acompanhamento já está na caixa.'); return false; }
    if (['protein', 'topping'].includes(item.kind) && order.piles.length >= 8) { notify('O bowl está cheio. Retira uma porção para trocar.'); return false; }
    if (item.kind === 'sauce' && (!points || points.filter(Boolean).length < 4)) {
      notify('Desenha o molho sobre o bowl.'); return false;
    }
    remember();
    if (item.kind === 'base') {
      order.base = item.key;
      bowl.animate?.([{scale: '1'}, {scale: '1.04 .97'}, {scale: '1'}], {duration: reduced() ? 0 : 280});
    } else if (item.kind === 'side') {
      order.side = item.key;
    } else if (item.kind === 'sauce') {
      order.strokes.push({key: item.key, points: points.slice()});
    } else {
      order.piles.push({key: item.key, uid: nextKey++, ...positionPile(point)});
    }
    repaint();
    notify(item.name + (item.kind === 'side' ? ' na caixa.' : ' no bowl.'));
    return true;
  }
  function targetAt(x, y, kind) {
    if (kind !== 'side') return inside(localPoint(x, y));
    const rect = compartment.getBoundingClientRect();
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }
  function tickGhost() {
    if (!gesture) { ghostFrame = 0; return; }
    const g = gesture;
    g.cx += (g.x - g.cx) * .6;
    g.cy += (g.y - g.cy) * .6;
    g.ghost.style.left = g.cx + 'px';
    g.ghost.style.top = g.cy + 'px';
    const drift = Math.min(26, Math.abs(g.x - g.cx) + Math.abs(g.y - g.cy));
    g.ghost.style.setProperty('--lift-shadow', (10 + drift / 2) + 'px');
    if (Math.hypot(g.x - g.cx, g.y - g.cy) > .4) ghostFrame = requestAnimationFrame(tickGhost);
    else ghostFrame = 0;
  }
  function updateHeld(x, y, paint = false) {
    if (!gesture) return;
    const g = gesture;
    g.x = x; g.y = y;
    const on = targetAt(x, y, g.item.kind);
    const target = g.item.kind === 'side' ? compartment : bowl;
    target.classList.toggle('can-drop', on);
    g.ghost.classList.toggle('pouring', on && g.item.kind === 'sauce' && paint);
    document.body.dataset.hand = on && g.item.kind === 'sauce' && paint ? 'pouring' : 'dragging';
    if (!ghostFrame) ghostFrame = requestAnimationFrame(tickGhost);
    if (paint && g.item.kind === 'sauce') {
      const point = localPoint(x, y);
      const last = g.points[g.points.length - 1];
      if (on && (!last || Math.hypot(point.x - last.x, point.y - last.y) > .006)) {
        g.points.push(point); drawSauces();
      } else if (!on && last) g.points.push(null);
    }
  }
  function pickup(button, x, y) {
    if (order.topped) return;
    const item = snapshotItem(button);
    if (item.kind !== 'base' && !order.base) { notify('Escolhe primeiro uma base para o teu bowl.'); return; }
    const ghost = element('div', 'held-food held-' + item.kind);
    ghost.setAttribute('aria-hidden', 'true');
    if (item.kind === 'sauce') {
      const bottle = $('.bottle', button) || button;
      const clone = bottle.cloneNode(true);
      clone.removeAttribute('id'); clone.removeAttribute('data-kind');
      clone.removeAttribute('data-item'); clone.removeAttribute('data-id');
      const rect = bottle.getBoundingClientRect();
      clone.style.setProperty('width', rect.width + 'px', 'important');
      clone.style.setProperty('height', rect.height + 'px', 'important');
      clone.style.setProperty('--liquid', getComputedStyle(bottle).getPropertyValue('--liquid'));
      clone.style.setProperty('--bottle-color', getComputedStyle(bottle).getPropertyValue('--bottle-color'));
      ghost.append(clone);
    } else {
      const image = element('img');
      image.src = item.photo;
      image.alt = '';
      ghost.append(image);
    }
    const width = bowl.getBoundingClientRect().width;
    ghost.style.setProperty('--portion-size', Math.max(52, width * (item.kind === 'side' ? .55 : .38)) + 'px');
    document.body.append(ghost);
    gesture = {item, button, ghost, x, y, cx: x, cy: y, startX: x, startY: y, latched: false, moved: false, points: []};
    button.classList.add('picked-up');
    document.body.classList.add('is-holding');
    updateHeld(x, y);
    document.body.dataset.hand = 'grab';
  }
  function clearHeld(flyHome = false) {
    if (!gesture) return;
    const {button, ghost, cx, cy} = gesture;
    gesture = null; activePointer = null;
    cancelAnimationFrame(ghostFrame); ghostFrame = 0;
    button.classList.remove('picked-up');
    document.body.classList.remove('is-holding');
    bowl.classList.remove('can-drop'); compartment.classList.remove('can-drop');
    document.body.dataset.hand = 'release';
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => { if (!gesture) document.body.dataset.hand = 'idle'; }, 180);
    if (flyHome && !reduced() && ghost.animate) {
      const rect = button.getBoundingClientRect();
      const anim = ghost.animate([{translate: '0 0', opacity: 1}, {translate: (rect.left + rect.width / 2 - cx) + 'px ' + (rect.top + rect.height / 2 - cy) + 'px', opacity: .15, scale: '.68'}], {duration: 260, easing:'cubic-bezier(.2,.8,.3,1)'});
      anim.onfinish = () => ghost.remove();
    } else ghost.remove();
    drawSauces();
  }
  function commitHeld(x, y) {
    const g = gesture;
    const valid = targetAt(x, y, g.item.kind);
    const isStroke = g.item.kind === 'sauce' && g.points.filter(Boolean).length >= 4;
    // Sauce can end outside the rim after a valid stroke.
    if (!valid && !isStroke) {
      clearHeld(true);
      notify(g.item.kind === 'side' ? 'Coloca o acompanhamento no espaço ao lado do bowl.' : 'Larga a porção dentro do bowl.');
      return;
    }
    const pts = g.item.kind === 'sauce' && g.latched && !g.moved ? sprinklePath() : g.points;
    clearHeld(g.item.kind === 'sauce');
    apply(g.item, localPoint(x, y), pts);
  }
  const isInteractive = () => document.body.classList.contains('open') && !order.topped && !document.querySelector('dialog[open]');
  document.addEventListener('pointerdown', event => {
    if (!isInteractive() || event.button !== 0 || !event.isPrimary) return;
    const button = event.target.closest(itemSelector);
    if (gesture?.latched && (!button || gesture.button === button)) {
      if (button === gesture.button || (!bowl.contains(event.target) && !compartment.contains(event.target))) { clearHeld(true); return; }
      activePointer = event.pointerId;
      gesture.startX = event.clientX; gesture.startY = event.clientY; gesture.moved = false;
      gesture.points = [];
      if (event.cancelable) event.preventDefault();
      updateHeld(event.clientX, event.clientY, true);
      return;
    }
    if (!button || button.disabled) return;
    if (gesture) clearHeld();
    pickup(button, event.clientX, event.clientY);
    if (gesture) {
      activePointer = event.pointerId;
      // Pan-x on the mobile ingredient shelf remains available to the browser.
      if (event.pointerType === 'mouse') event.preventDefault();
    }
  });
  document.addEventListener('pointermove', event => {
    if (!gesture || (activePointer !== null && event.pointerId !== activePointer) || !event.isPrimary) return;
    if (activePointer !== null && Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) > 5) gesture.moved = true;
    updateHeld(event.clientX, event.clientY, activePointer !== null);
  });
  document.addEventListener('pointerup', event => {
    if (!gesture || event.pointerId !== activePointer) return;
    if (!gesture.latched && !gesture.moved) {
      gesture.latched = true; activePointer = null;
      if (event.pointerType === 'touch') gesture.ghost.classList.add('awaiting-touch');
      notify(gesture.item.kind === 'sauce' ? 'Desenha no bowl, ou toca para aplicar o molho.' :
        gesture.item.kind === 'side' ? 'Toca no compartimento ao lado do bowl.' : 'Escolhe um ponto no bowl.');
    } else {
      updateHeld(event.clientX, event.clientY, true);
      commitHeld(event.clientX, event.clientY);
      lastDrop = performance.now();
    }
  });
  document.addEventListener('pointercancel', event => {
    if (activePointer === event.pointerId) clearHeld(true);
  });
  window.addEventListener('blur', () => clearHeld());
  let lastDrop = -Infinity;
  document.addEventListener('click', event => {
    if (!isInteractive() || gesture || performance.now() - lastDrop < 240) return;
    const portion = event.target.closest('.food-portion');
    if (portion) {
      const id = Number(portion.dataset.uid), index = order.piles.findIndex(p => p.uid === id);
      if (index < 0) return;
      const item = items.get(order.piles[index].key);
      remember(); order.piles.splice(index, 1);
      const source = $$(itemSelector).find(button => snapshotItem(button).key === item.key);
      if (!reduced() && source && portion.animate) {
        const rect = portion.getBoundingClientRect(), target = source.getBoundingClientRect();
        const clone = portion.cloneNode(true);
        clone.className = 'returning-portion'; clone.tabIndex = -1; clone.setAttribute('aria-hidden', 'true');
        Object.assign(clone.style,{left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px'});
        document.body.append(clone);
        const animation = clone.animate([{translate: '0 0'}, {translate: (target.left + target.width/2 - rect.left - rect.width/2) + 'px ' + (target.top + target.height/2 - rect.top - rect.height/2) + 'px', scale: '.45', opacity: 0}], {duration: 360});
        animation.onfinish = () => clone.remove();
      }
      repaint(); notify(item.name + ' retirado do bowl.'); return;
    }
    // Assistive technology and keyboard-activated buttons produce a zero-detail click.
    const button = event.target.closest(itemSelector);
    if (button && event.detail === 0) {
      const item = snapshotItem(button);
      const angle = order.piles.length * 2.4;
      apply(item, {x: .5 + .22 * Math.cos(angle), y: .5 + .22 * Math.sin(angle)}, item.kind === 'sauce' ? sprinklePath() : null);
    }
  });
  function closeFlow() {
    clearTimeout(receiptTimer);
    [finishDialog, checkoutDialog, confirmationDialog].forEach(node => { node?.close(); node?.remove(); });
    finishDialog = checkoutDialog = confirmationDialog = null;
  }
  function undo() {
    if (!history.length) return;
    clearHeld(); closeFlow();
    order = history.pop(); repaint();
    if (order.topped) openReceipt();
    else notify('Última alteração desfeita.');
  }
  function restart() {
    clearHeld(); closeFlow();
    order = blank(); history.length = 0; nextKey = 1; repaint();
    notify('Vamos começar. Escolhe uma base.');
    window.dispatchEvent(new Event('builder:reset'));
  }
  function editBowl() {
    closeFlow(); order.topped = false; order.delivery = false;
    // Unfreeze the bowl and discard snapshots created solely by checkout.
    while (history.length && history.at(-1).topped) history.pop();
    if (history.length && JSON.stringify(history.at(-1)) === JSON.stringify(order)) history.pop();
    repaint(); $('#finish')?.focus();
  }
  function dialog(className, label) {
    const node = element('dialog', className);
    node.setAttribute('aria-label', label);
    document.body.append(node);
    return node;
  }
  function action(text, fn, className) {
    const button = element('button', className || 'flow-primary', text);
    button.type = 'button'; button.addEventListener('click', fn);
    return button;
  }
  function line(left, right, className) {
    const row = element('div', className);
    row.append(element('span', '', left), element('span', '', right));
    return row;
  }
  function openReceipt() {
    if (!order.topped || finishDialog) return;
    finishDialog = dialog('builder-receipt', 'Talão do teu bowl');
    finishDialog.addEventListener('cancel', event => {event.preventDefault(); editBowl();});
    const heading = element('h2', '', 'O teu bowl');
    const brand = element('div', 'receipt-brand', 'POKE HOUSE');
    const sub = element('p', 'receipt-meta', 'TALÃO DEMONSTRATIVO · 1 BOWL');
    const list = element('div', 'receipt-list');
    const grouped = new Map();
    for (const key of units()) grouped.set(key, (grouped.get(key) || 0) + 1);
    for (const [key, count] of grouped) {
      const item = items.get(key);
      const row = line(count + ' × ' + item.name, item.price ? money(item.price * count) : 'Incluído', 'receipt-line');
      row.style.setProperty('--line', list.childElementCount);
      list.append(row);
    }
    const last = line('1 × ' + garnishNames[order.garnish], 'Incluído', 'receipt-line');
    last.style.setProperty('--line', list.childElementCount); list.append(last);
    const modes = element('fieldset', 'delivery-mode');
    modes.append(element('legend', '', 'Como preferes receber?'));
    const totalRow = line('Total', money(total()), 'receipt-total');
    for (const [value, text] of [['pickup', 'Recolha'], ['delivery','Entrega +4 €']]) {
      const option = element('label'); const input = element('input');
      input.type = 'radio'; input.name = 'fulfilment'; input.value = value;
      input.checked = (value === 'delivery') === order.delivery;
      input.addEventListener('change', () => {
        if (input.checked) { remember(); order.delivery = value === 'delivery'; animateTotal(); totalRow.lastChild.textContent = money(total()); }
      });
      option.append(input, document.createTextNode(text)); modes.append(option);
    }
    finishDialog.append(brand, sub, heading, list, modes, totalRow,
      action('Continuar ↗', openCheckout),
      action('← Voltar à bancada', editBowl, 'flow-back'));
    finishDialog.showModal();
  }
  function openCheckout() {
    finishDialog?.close();
    checkoutDialog?.remove();
    checkoutDialog = dialog('builder-checkout', 'Checkout demonstrativo');
    const goBack = () => {checkoutDialog.close(); checkoutDialog.remove(); checkoutDialog = null; finishDialog.showModal();};
    checkoutDialog.addEventListener('cancel', event => { event.preventDefault(); goBack(); });
    const heading = element('h2', '', 'Tudo pronto?');
    const description = element('p', '', 'Simulação local. Usa dados fictícios para experimentar a finalização.');
    const form = element('form', 'checkout-form');
    const nameLabel = element('label', '', 'Nome para o bowl');
    const nameInput = element('input');
    nameInput.required = true; nameInput.maxLength = 45; nameInput.placeholder = 'Ex. Alex'; nameInput.autocomplete = 'off';
    nameLabel.append(nameInput);
    const modeLabel = element('label', '', order.delivery ? 'Morada de demonstração' : 'Ponto de recolha de demonstração');
    const select = element('select');
    for (const opt of order.delivery ? ['Rua do Jardim, 12', 'Avenida do Parque, 45'] : ['Balcão do jardim', 'Balcão da praça']) select.append(element('option', '', opt));
    modeLabel.append(select);
    const submit = element('button', 'flow-primary', 'Concluir simulação ↗'); submit.type = 'submit';
    form.append(nameLabel, modeLabel, line('1 bowl · Total demonstrativo', money(total()), 'receipt-total'), submit, action('← Voltar ao talão', goBack, 'flow-back'));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!nameInput.value.trim()) { nameInput.setCustomValidity('Escreve um nome para o bowl.'); nameInput.reportValidity(); return; }
      checkoutDialog.close();
      confirmationDialog = dialog('builder-checkout builder-confirmation', 'Simulação concluída');
      const tick = element('span', 'confirm-tick', '✓'); tick.setAttribute('aria-hidden', 'true');
      confirmationDialog.append(tick, element('h2', '', 'Bowl feito!'), element('p', '', nameInput.value.trim() + ', concluíste a simulação de um bowl por ' + money(total()) + '.'), action('Criar outro bowl ↗', restart));
      confirmationDialog.addEventListener('cancel', event => {event.preventDefault(); restart();});
      confirmationDialog.showModal();
    });
    nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
    checkoutDialog.append(heading, description, form); checkoutDialog.showModal();
  }
  function finish() {
    if (!order.base || !order.piles.length || order.topped) return;
    clearHeld();
    remember(); order.topped = true; repaint();
    notify('O teu bowl está pronto!');
    receiptTimer = setTimeout(openReceipt, reduced() ? 0 : 680);
  }
  $('#finish')?.addEventListener('click', finish);
  $('#undo')?.addEventListener('click', undo);
  $('#reset')?.addEventListener('click', restart);
  document.addEventListener('change', event => {
    if (event.target.matches('[name="garnish"], #garnish')) saveGarnish(event.target.value);
  });
  document.addEventListener('click', event => {
    const choice = event.target.closest('[data-garnish]');
    if (choice) saveGarnish(choice.dataset.garnish);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && gesture) {clearHeld(true); notify('Seleção cancelada.');}
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z' && !event.shiftKey && !event.target.closest('input, textarea, select') && !checkoutDialog?.open && !confirmationDialog?.open) {
      if (document.body.classList.contains('open') && (!document.querySelector('dialog[open]') || finishDialog?.open)) {event.preventDefault(); undo();}
    }
    if ((event.key === 'Enter' || event.key === ' ') && gesture && [bowl, compartment].includes(event.target)) {
      event.preventDefault();
      const wanted = gesture.item.kind === 'side' ? compartment : bowl;
      if (wanted === event.target) {
        const item = gesture.item;
        clearHeld(); apply(item, {x: .5,y: .5}, item.kind === 'sauce' ? sprinklePath() : null);
      }
    }
  });
  catalog();
  repaint();
  window.addEventListener('builder:open', repaint);
})();
