(function () {
  if (typeof openModal !== 'function' || typeof renderInventory !== 'function') return;
  const $ = selector => document.querySelector(selector);
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
  const safe = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const availableSuppliers = () => state.suppliers.filter(item => item.active !== false).sort((a,b) => a.name.localeCompare(b.name, 'pt-BR'));
  const chosenSupplier = input => availableSuppliers().find(item => normalize(item.name) === normalize(input?.value));
  const supplierPicker = (id, value = '', entries = availableSuppliers()) => `<div class="field wide workflow-supplier-field"><label for="${id}">Fornecedora</label><div class="workflow-combo"><input id="${id}" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" placeholder="Digite para buscar a fornecedora" autocomplete="off" required value="${safe(value)}"><button type="button" class="workflow-combo-chevron" aria-label="Mostrar fornecedoras"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="workflow-combo-options" hidden>${entries.map(item => `<button type="button" data-supplier-name="${safe(item.name)}">${safe(item.name)}</button>`).join('')}<span class="workflow-combo-empty" hidden>Nenhuma fornecedora encontrada</span></div></div></div>`;
  const previousOpenModal = openModal;
  let addDraftRows = null;

  function setupSupplierPickers() {
    $('#modalBody').querySelectorAll('.workflow-combo').forEach(combo => {
      const input = combo.querySelector('input');
      const options = combo.querySelector('.workflow-combo-options');
      const buttons = [...options.querySelectorAll('[data-supplier-name]')];
      const empty = options.querySelector('.workflow-combo-empty');
      const close = () => { options.hidden = true; input.setAttribute('aria-expanded', 'false'); combo.classList.remove('is-open'); };
      const render = (all = false) => {
        const words = all ? [] : normalize(input.value).split(/\s+/).filter(Boolean);
        let count = 0;
        buttons.forEach(button => {
          const match = words.every(word => normalize(button.dataset.supplierName).includes(word));
          button.hidden = !match || count >= 40;
          if (match) count++;
        });
        empty.hidden = count > 0;
        options.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        combo.classList.add('is-open');
      };
      input.addEventListener('focus', () => render(true));
      input.addEventListener('input', () => render());
      input.addEventListener('blur', () => setTimeout(close, 150));
      input.addEventListener('keydown', event => {
        if (event.key === 'Escape') close();
        if (event.key === 'ArrowDown') { event.preventDefault(); render(); buttons.find(button => !button.hidden)?.focus(); }
      });
      combo.querySelector('.workflow-combo-chevron').addEventListener('click', () => {
        if (options.hidden) { input.focus(); render(true); } else close();
      });
      buttons.forEach(button => {
        button.addEventListener('mousedown', event => event.preventDefault());
        button.addEventListener('click', () => {
          input.value = button.dataset.supplierName;
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.focus({ preventScroll: true });
          close();
        });
        button.addEventListener('keydown', event => {
          if (event.key === 'Escape') { close(); input.focus(); }
        });
      });
    });
  }

  function showForm(kind, title, subtitle, body, submitLabel) {
    const dialog = $('#modal');
    const form = $('#modalForm');
    form.dataset.kind = kind;
    form.dataset.id = '';
    $('#modalEyebrow').textContent = 'Brechó da Maria';
    $('#modalTitle').textContent = title;
    $('#modalSubtitle').textContent = subtitle;
    $('#modalBody').innerHTML = body;
    setupSupplierPickers();
    const submit = $('#modalSubmit');
    submit.hidden = !submitLabel;
    submit.disabled = false;
    submit.textContent = submitLabel || '';
    if (!dialog.open) dialog.showModal();
  }

  function addRow(name = '', price = '') {
    const number = $('#unifiedRows').children.length + 1;
    const row = document.createElement('div');
    row.className = 'batch-piece-row';
    row.innerHTML = `<label class="field"><span>Descrição da peça ${number}</span><input name="batchName" required placeholder="Descrição da peça" value="${safe(name)}"></label><label class="field batch-price"><span>Valor</span><input name="batchPrice" type="number" min="0" step="0.01" required placeholder="0,00" value="${safe(price)}"></label><button type="button" class="batch-remove" aria-label="Remover peça ${number}">×</button>`;
    $('#unifiedRows').append(row);
    renumberRows();
  }
  function renumberRows() {
    [...$('#unifiedRows').children].forEach((row, index) => {
      row.querySelector('.field span').textContent = `Descrição da peça ${index + 1}`;
      row.querySelector('.batch-remove').hidden = index === 0;
    });
  }
  function currentAddRows() {
    return [...$('#unifiedRows').children].map(row => ({
      name: row.querySelector('[name="batchName"]').value,
      price: row.querySelector('[name="batchPrice"]').value,
    }));
  }
  function openAdd() {
    const draft = addDraftRows;
    addDraftRows = null;
    const filterName = $('#inventorySupplier')?.value;
    const preferredId = addDraft?.supplierId || draft?.supplierId;
    const selected = preferredId
      ? state.suppliers.find(item => String(item.id) === String(preferredId))
      : state.suppliers.find(item => normalize(item.name) === normalize(filterName));
    addDraft = null;
    showForm('addUnified', 'Cadastrar peça', '',
      `<div class="wide workflow-supplier-line">${supplierPicker('addSupplierLookup', selected?.name || '')}<button type="button" class="small-button" id="newSupplierInside">＋ Criar nova fornecedora</button></div><div class="wide batch-rows" id="unifiedRows"></div><button class="secondary-button wide" type="button" id="addUnifiedRow">＋ Outra peça</button>`, 'Adicionar ao estoque');
    (draft?.rows?.length ? draft.rows : [{}]).forEach(row => addRow(row.name, row.price));
  }

  function choice(item, group, checked = false, extra = false) {
    const value = Number(item.salePrice ?? item.price ?? 0);
    return `<label class="workflow-choice"><input type="checkbox" name="${group}" value="${safe(item.id)}" ${checked ? 'checked' : ''}><span class="workflow-choice-name">${safe(item.name)}<small>${safe(item.status)}</small></span>${extra ? `<span class="workflow-sale"><small>Valor da venda</small><input type="number" name="extraPrice" data-item-id="${safe(item.id)}" step="0.01" value="${value}" aria-label="Valor da venda de ${safe(item.name)}"></span>` : `<strong>${money.format(value)}</strong>`}</label>`;
  }
  function renderSettlePieces() {
    const selected = chosenSupplier($('#settleSupplierLookup'));
    const container = $('#settlePieceGroups');
    if (!selected) { container.innerHTML = '<p class="workflow-help">Escolha uma fornecedora nas opções exibidas.</p>'; updateSettleButton(); return; }
    const items = state.items.filter(item => String(item.supplierId) === String(selected.id));
    const pending = items.filter(item => item.status === 'Vendida e não acertada');
    const others = items.filter(item => item.status === 'Em estoque');
    container.innerHTML = `<div class="wide"><h3 class="workflow-subheading">Vendi e não acertei</h3><div class="workflow-choices">${pending.map(item => choice(item, 'settleItem', true)).join('') || '<p class="workflow-help">Nenhuma peça pendente desta fornecedora.</p>'}</div></div>${others.length ? `<button type="button" class="secondary-button wide" id="showOtherSettle" aria-expanded="false">Selecionar mais peças dessa fornecedora pra acertar</button><div class="wide workflow-extra" id="otherSettle" hidden><p class="workflow-help">Estas peças estão em estoque. Ao acertá-las, a venda será registrada pelo valor indicado abaixo.</p><div class="workflow-choices">${others.map(item => choice(item, 'settleItem', false, true)).join('')}</div></div>` : ''}`;
    updateSettleButton();
  }
  function updateSettleButton() {
    if ($('#modalForm')?.dataset.kind !== 'settleExpanded') return;
    const count = $('#modalBody').querySelectorAll('[name="settleItem"]:checked').length;
    $('#modalSubmit').textContent = `Confirmar ${count} acerto${count === 1 ? '' : 's'}`;
  }
  function openSettle() {
    const first = availableSuppliers().find(s => state.items.some(item => item.supplierId === s.id && item.status === 'Vendida e não acertada'));
    showForm('settleExpanded', 'Acertar peças', 'As peças pendentes já vêm selecionadas. Você também pode incluir outras peças da mesma fornecedora.',
      `${supplierPicker('settleSupplierLookup', first?.name || '')}<div class="wide workflow-groups" id="settlePieceGroups"></div>`, 'Confirmar acerto');
    renderSettlePieces();
  }

  function openReturnChoice() {
    showForm('returnChoice', 'Devolver ou separar', '',
      '<div class="wide workflow-choice-actions"><button type="button" class="secondary-button" id="chooseSeparate">Separar pra devolução</button><button type="button" class="secondary-button" id="chooseReturn">Devolver</button></div>', '');
  }
  function openSeparateSupplier() {
    const stockSuppliers = availableSuppliers().filter(s => state.items.some(item => item.supplierId === s.id && item.status === 'Em estoque'));
    showForm('chooseSeparateSupplier', 'Separar pra devolução', '',
      stockSuppliers.length ? supplierPicker('separateSupplierLookup', '', stockSuppliers) : '<p class="wide workflow-help">Não há peças em estoque para separar.</p>', stockSuppliers.length ? 'Ver peças em estoque' : '');
  }
  function renderReturnPieces() {
    const selected = chosenSupplier($('#returnSupplierLookup'));
    const container = $('#returnPieceGroups');
    if (!selected) { container.innerHTML = '<p class="workflow-help">Escolha uma fornecedora nas opções exibidas.</p>'; updateReturnButton(); return; }
    const items = state.items.filter(item => String(item.supplierId) === String(selected.id));
    const separated = items.filter(item => item.status === 'Separado pra devolução');
    const others = items.filter(item => item.status === 'Em estoque');
    container.innerHTML = `<div class="wide"><h3 class="workflow-subheading">Separadas pra devolução</h3><div class="workflow-choices">${separated.map(item => choice(item, 'returnItem', true)).join('') || '<p class="workflow-help">Nenhuma peça separada desta fornecedora.</p>'}</div></div>${others.length ? `<button type="button" class="secondary-button wide" id="showOtherReturn" aria-expanded="false">Selecionar mais peças dessa fornecedora pra devolver</button><div class="wide workflow-extra" id="otherReturn" hidden><p class="workflow-help">Estas peças ainda estão em estoque e serão marcadas diretamente como devolvidas.</p><label class="field"><span>Buscar outra peça</span><input id="returnMoreSearch" type="search" placeholder="Digite qualquer palavra da descrição" autocomplete="off"></label><div class="workflow-choices">${others.map(item => choice(item, 'returnItem')).join('')}</div></div>` : ''}`;
    updateReturnButton();
  }
  function updateReturnButton() {
    if ($('#modalForm')?.dataset.kind !== 'returnExpanded') return;
    const count = $('#modalBody').querySelectorAll('[name="returnItem"]:checked').length;
    $('#modalSubmit').textContent = `Devolver ${count} peça${count === 1 ? '' : 's'}`;
  }
  function openReturnPieces() {
    const first = availableSuppliers().find(s => state.items.some(item => item.supplierId === s.id && item.status === 'Separado pra devolução'));
    showForm('returnExpanded', 'Devolver peças', 'As peças separadas já vêm selecionadas. Você pode incluir outras da mesma fornecedora.',
      `${supplierPicker('returnSupplierLookup', first?.name || '')}<div class="wide workflow-groups" id="returnPieceGroups"></div>`, 'Confirmar devolução');
    renderReturnPieces();
  }

  openModal = function (kind, id) {
    if (kind === 'add') return openAdd();
    if (kind === 'settle') return openSettle();
    $('#modalSubmit').hidden = false;
    previousOpenModal(kind, id);
    if (kind === 'sell') $('#modalSubtitle').textContent = '';
    if (kind === 'supplier') {
      const notes = $('#modalBody [name="supplierNotes"]')?.closest('label');
      if (notes) $('#modalBody').append(notes);
    }
  };
  openReturnModal = openReturnChoice;
  const previousOpenPieceView = openPieceView;
  openPieceView = function (...args) {
    $('#modalSubmit').hidden = false;
    return previousOpenPieceView(...args);
  };

  document.addEventListener('click', event => {
    if (!event.target.closest('[data-action="return"]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openReturnChoice();
  }, true);

  $('#modalBody')?.addEventListener('click', event => {
    const target = event.target;
    if (target.closest('#newSupplierInside') && $('#modalForm').dataset.kind === 'addUnified') {
      event.preventDefault(); event.stopImmediatePropagation();
      addDraftRows = { supplierId: chosenSupplier($('#addSupplierLookup'))?.id || '', rows: currentAddRows() };
      addDraft = { supplierId: addDraftRows.supplierId };
      $('#modal').close();
      openModal('supplier');
    } else if (target.closest('#addUnifiedRow')) {
      addRow();
      $('#unifiedRows .batch-piece-row:last-child [name="batchName"]')?.focus();
    } else if (target.closest('#unifiedRows .batch-remove')) {
      target.closest('.batch-piece-row')?.remove(); renumberRows();
    } else if (target.closest('#chooseSeparate')) {
      openSeparateSupplier();
    } else if (target.closest('#chooseReturn')) {
      openReturnPieces();
    } else if (target.closest('#showOtherSettle, #showOtherReturn')) {
      const button = target.closest('button');
      const section = button.id === 'showOtherSettle' ? $('#otherSettle') : $('#otherReturn');
      section.hidden = !section.hidden;
      button.setAttribute('aria-expanded', String(!section.hidden));
      button.textContent = section.hidden ? (button.id === 'showOtherSettle' ? 'Selecionar mais peças dessa fornecedora pra acertar' : 'Selecionar mais peças dessa fornecedora pra devolver') : 'Ocultar outras peças';
    }
  }, true);
  $('#modalBody')?.addEventListener('input', event => {
    if (event.target.id === 'settleSupplierLookup') renderSettlePieces();
    if (event.target.id === 'returnSupplierLookup') renderReturnPieces();
    if (event.target.id === 'returnMoreSearch') {
      const words = normalize(event.target.value).split(/\s+/).filter(Boolean);
      $('#otherReturn')?.querySelectorAll('.workflow-choice').forEach(row => {
        row.hidden = !words.every(word => normalize(row.querySelector('.workflow-choice-name')?.textContent).includes(word));
      });
    }
  });
  $('#modalForm')?.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.id === 'returnMoreSearch') { event.preventDefault(); return; }
    if (event.key !== 'Enter' || event.currentTarget.dataset.kind !== 'addUnified') return;
    if (event.target.name === 'batchName') {
      event.preventDefault();
      event.target.closest('.batch-piece-row')?.querySelector('[name="batchPrice"]')?.focus();
    } else if (event.target.name === 'batchPrice') {
      event.preventDefault();
      addRow();
      $('#unifiedRows .batch-piece-row:last-child [name="batchName"]')?.focus();
    }
  }, true);
  $('#modalBody')?.addEventListener('change', event => {
    if (event.target.id === 'settleSupplierLookup') renderSettlePieces();
    if (event.target.id === 'returnSupplierLookup') renderReturnPieces();
    if (event.target.name === 'settleItem') updateSettleButton();
    if (event.target.name === 'returnItem') updateReturnButton();
  });

  $('#modalForm')?.addEventListener('submit', async event => {
    const kind = event.currentTarget.dataset.kind;
    if (!['addUnified','settleExpanded','chooseSeparateSupplier','returnExpanded','returnChoice'].includes(kind)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (kind === 'returnChoice') return;
    if (kind === 'chooseSeparateSupplier') {
      const selected = chosenSupplier($('#separateSupplierLookup'));
      if (!selected || !state.items.some(item => item.supplierId === selected.id && item.status === 'Em estoque')) { toast('Escolha uma fornecedora com peças em estoque.'); return; }
      $('#modal').close();
      $('#inventorySearch').value = '';
      $('#inventoryPrice').value = '';
      $('#inventorySupplier').value = selected.name;
      activeStatus = 'Em estoque';
      const actions = $('#showInventoryActions');
      if (actions && !actions.checked) {
        actions.checked = true;
        actions.dispatchEvent(new Event('change', { bubbles: true }));
        $('.inventory-action-toggle-button').textContent = 'Não mostrar ações';
        $('.inventory-action-toggle-button').setAttribute('aria-pressed', 'true');
      }
      renderInventory();
      go('estoque');
      return;
    }
    let action, payload, success;
    if (kind === 'addUnified') {
      const selected = chosenSupplier($('#addSupplierLookup'));
      if (!selected) { toast('Escolha uma fornecedora nas opções exibidas.'); return; }
      const rows = currentAddRows();
      if (!rows.length || rows.some(row => !row.name.trim() || row.price === '' || !(Number(row.price) >= 0))) { toast('Preencha a descrição e o valor de cada peça.'); return; }
      action = 'addPiecesBatch';
      payload = { items: rows.map(row => ({ name: row.name.trim(), price: Number(row.price), supplierId: selected.id })) };
      success = `${rows.length} peça${rows.length === 1 ? '' : 's'} adicionada${rows.length === 1 ? '' : 's'} ✓`;
    } else {
      const selected = chosenSupplier($(kind === 'settleExpanded' ? '#settleSupplierLookup' : '#returnSupplierLookup'));
      if (!selected) { toast('Escolha uma fornecedora nas opções exibidas.'); return; }
      const fieldName = kind === 'settleExpanded' ? 'settleItem' : 'returnItem';
      const ids = [...$('#modalBody').querySelectorAll(`[name="${fieldName}"]:checked`)].map(input => input.value);
      if (!ids.length) { toast('Selecione ao menos uma peça.'); return; }
      if (kind === 'settleExpanded') {
        const prices = {};
        for (const id of ids) {
          const item = state.items.find(piece => String(piece.id) === String(id));
          if (item?.status !== 'Em estoque') continue;
          const input = [...$('#modalBody').querySelectorAll('[name="extraPrice"]')].find(element => element.dataset.itemId === id);
          const value = Number(input?.value);
          if (!(value > 0)) { toast('Informe o valor da venda das outras peças.'); input?.focus(); return; }
          prices[id] = value;
        }
        if (Object.keys(prices).length && state.workflowV34 !== true) { toast('Atualize o Apps Script antes de acertar outras peças.'); return; }
        action = 'settlePieces'; payload = { itemIds: ids, otherSalePrices: prices }; success = `${ids.length} peça${ids.length === 1 ? '' : 's'} acertada${ids.length === 1 ? '' : 's'} ✓`;
      } else {
        action = 'returnPieces'; payload = { itemIds: ids }; success = `${ids.length} peça${ids.length === 1 ? '' : 's'} devolvida${ids.length === 1 ? '' : 's'} ✓`;
      }
    }
    const button = $('#modalSubmit');
    const label = button.textContent;
    button.disabled = true;
    button.innerHTML = '<span class="action-spinner" aria-hidden="true"></span> Processando';
    try {
      await api(action, payload);
      button.innerHTML = '✓ Confirmado';
      await refresh(true);
      $('#modal').close();
      toast(success);
    } catch (error) {
      toast(error.message === 'UNKNOWN_ACTION' ? 'Atualize o Apps Script para usar esta ação.' : error.message);
    } finally { button.disabled = false; button.textContent = label; }
  }, true);

  const previousDashboard = renderDashboard;
  renderDashboard = function () {
    previousDashboard();
    $('#attentionList')?.querySelectorAll('.attention-row').forEach(row => {
      const label = row.querySelector('strong')?.textContent || '';
      row.dataset.attentionStatus = label.includes('acerto') ? 'Vendida e não acertada' : 'Separado pra devolução';
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.setAttribute('aria-label', `Ver peças: ${label}`);
    });
  };
  const previousHistory = renderHistory;
  renderHistory = function () {
    previousHistory();
    $('#historyTimeline')?.querySelectorAll('.timeline-item').forEach((row, index) => {
      const type = state.movements[index]?.type;
      if (type === 'Vendi e não acertei') row.querySelector('.timeline-dot').textContent = '↗';
      if (type === 'Já acertado') row.querySelector('.timeline-dot').textContent = '✓';
    });
  };
  const openAttention = row => {
    $('#inventorySearch').value = '';
    $('#inventorySupplier').value = '';
    $('#inventoryPrice').value = '';
    activeStatus = row.dataset.attentionStatus;
    renderInventory();
    go('estoque');
  };
  $('#attentionList')?.addEventListener('click', event => {
    const row = event.target.closest('[data-attention-status]');
    if (row) openAttention(row);
  });
  $('#attentionList')?.addEventListener('keydown', event => {
    if (!['Enter',' '].includes(event.key)) return;
    const row = event.target.closest('[data-attention-status]');
    if (row) { event.preventDefault(); openAttention(row); }
  });

  const oldToggle = $('#showInventoryActions');
  if (oldToggle) {
    oldToggle.closest('.show-actions-toggle').hidden = true;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary-button inventory-action-toggle-button';
    const update = () => {
      button.textContent = oldToggle.checked ? 'Não mostrar ações' : 'Mostrar ações';
      button.setAttribute('aria-pressed', String(oldToggle.checked));
    };
    button.addEventListener('click', () => {
      oldToggle.checked = !oldToggle.checked;
      oldToggle.dispatchEvent(new Event('change', { bubbles: true }));
      update();
    });
    $('#inventoryOrder').insertAdjacentElement('afterend', button);
    update();
  }
  let inventoryRenderTimer;
  const scheduleInventoryRender = () => {
    clearTimeout(inventoryRenderTimer);
    inventoryRenderTimer = setTimeout(renderInventory, 140);
  };
  for (const id of ['inventorySearch','inventorySupplier','inventoryPrice']) {
    $(`#${id}`)?.addEventListener('input', event => {
      event.stopImmediatePropagation();
      if (id === 'inventorySupplier') window.brechoUpdateInventorySupplierOptions?.();
      scheduleInventoryRender();
    }, true);
  }
  $('#inventorySupplier')?.addEventListener('change', event => { event.stopImmediatePropagation(); clearTimeout(inventoryRenderTimer); renderInventory(); window.brechoUpdateInventorySupplierOptions?.(); }, true);
  $('#inventoryOrder')?.addEventListener('change', event => { event.stopImmediatePropagation(); renderInventory(); }, true);
  $('#inventoryStatus')?.addEventListener('change', event => { event.stopImmediatePropagation(); activeStatus = event.target.value; renderInventory(); }, true);
  $('#supplierSearch')?.addEventListener('input', event => { event.stopImmediatePropagation(); renderSuppliers(); }, true);
  $('#supplierOrder')?.addEventListener('change', event => { event.stopImmediatePropagation(); renderSuppliers(); }, true);
})();
