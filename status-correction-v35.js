(function () {
  if (typeof renderInventory !== 'function' || typeof api !== 'function') return;
  const $ = selector => document.querySelector(selector);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const dateValue = value => value ? String(value).slice(0, 10) : [new Date().getFullYear(), String(new Date().getMonth() + 1).padStart(2, '0'), String(new Date().getDate()).padStart(2, '0')].join('-');
  const currentPiece = () => state.items.find(item => String(item.id) === String($('#modalForm').dataset.id));

  const previousInventory = renderInventory;
  renderInventory = function () {
    previousInventory();
    document.querySelectorAll('#inventoryRows .inventory-actions, #inventoryCards .inventory-actions').forEach(actions => {
      const id = actions.querySelector('[data-piece-id]')?.dataset.pieceId;
      if (!id || actions.querySelector('[data-correct-piece]')) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'inventory-action';
      button.dataset.correctPiece = id;
      button.textContent = 'Corrigir situação';
      actions.querySelector('[data-list-action="delete"]')?.before(button);
    });
  };

  function renderCorrectionFields() {
    const item = currentPiece();
    const target = $('#correctStatus')?.value;
    const fields = $('#correctionExtraFields');
    if (!item || !fields) return;
    const sale = target === 'Vendida e não acertada' || target === 'Já acertei';
    fields.innerHTML = sale
      ? `<label class="field"><span>Valor da venda</span><input name="correctSalePrice" type="number" min="0.01" step="0.01" value="${Number(item.salePrice ?? item.price ?? 0)}" required></label><label class="field"><span>Data da venda</span><input name="correctSoldDate" type="date" value="${dateValue(item.soldAt)}" required></label>${target === 'Já acertei' ? `<label class="field wide"><span>Data do acerto</span><input name="correctSettledDate" type="date" value="${dateValue(item.settledAt)}" required></label>` : ''}<p class="workflow-help wide">A venda e o repasse serão calculados com esse valor.</p>`
      : target === 'Devolvida'
        ? `<label class="field wide"><span>Data da devolução</span><input name="correctReturnedDate" type="date" value="${dateValue(item.returnedAt)}" required></label><p class="workflow-help wide">Se houver venda ou acerto registrado nesta peça, eles sairão dos relatórios.</p>`
        : target === 'Em estoque' || target === 'Separado pra devolução'
          ? '<p class="workflow-help wide">Se houver venda ou acerto registrado nesta peça, eles sairão dos relatórios.</p>'
          : '';
  }

  function openCorrection(id) {
    const item = state.items.find(piece => String(piece.id) === String(id));
    if (!item) return;
    const form = $('#modalForm');
    form.dataset.kind = 'correctStatus';
    form.dataset.id = id;
    $('#modalEyebrow').textContent = 'Brechó da Maria';
    $('#modalTitle').textContent = 'Corrigir situação';
    $('#modalSubtitle').textContent = item.name;
    $('#modalSubmit').hidden = false;
    $('#modalSubmit').textContent = 'Salvar correção';
    $('#modalBody').innerHTML = `<div class="wide correction-current"><span>Situação atual</span><strong>${safe(item.status)}</strong></div><label class="field wide"><span>Nova situação</span><select id="correctStatus" name="correctStatus" required><option value="">Escolha a situação correta</option>${STATUSES.filter(status => status !== item.status).map(status => `<option value="${safe(status)}">${safe(status)}</option>`).join('')}</select></label><div class="wide correction-fields" id="correctionExtraFields"></div><label class="field wide"><span>Motivo da correção (opcional)</span><input name="correctReason" maxlength="300" placeholder="Ex.: venda registrada por engano"></label>`;
    if (!$('#modal').open) $('#modal').showModal();
  }

  ['#inventoryRows', '#inventoryCards'].forEach(selector => {
    $(selector)?.addEventListener('click', event => {
      const button = event.target.closest('[data-correct-piece]');
      if (!button) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openCorrection(button.dataset.correctPiece);
    }, true);
  });
  $('#modalBody')?.addEventListener('change', event => {
    if (event.target.id === 'correctStatus') renderCorrectionFields();
  });

  function confirmCorrection(item, target) {
    let dialog = $('#correctionConfirmDialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'correctionConfirmDialog';
      dialog.className = 'correction-confirm-dialog';
      dialog.innerHTML = '<div class="correction-confirm-card"><div class="correction-confirm-icon">!</div><h2>Confirmar correção?</h2><p id="correctionConfirmText"></p><div class="correction-confirm-actions"><button type="button" class="secondary-button" id="correctionCancel">Voltar</button><button type="button" class="primary-button" id="correctionAccept">Confirmar correção</button></div></div>';
      document.body.append(dialog);
    }
    dialog.querySelector('#correctionConfirmText').textContent = `“${item.name}”: ${item.status} → ${target}. Os cálculos de venda e repasse serão atualizados.`;
    return new Promise(resolve => {
      const finish = answer => { dialog.close(); resolve(answer); };
      dialog.querySelector('#correctionCancel').onclick = () => finish(false);
      dialog.querySelector('#correctionAccept').onclick = () => finish(true);
      dialog.oncancel = event => { event.preventDefault(); finish(false); };
      dialog.showModal();
    });
  }

  $('#modalForm')?.addEventListener('submit', async event => {
    if (event.currentTarget.dataset.kind !== 'correctStatus') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (state.correctionV35 !== true) { toast('Atualize o Apps Script antes de corrigir a situação de uma peça.'); return; }
    const item = currentPiece();
    const form = new FormData(event.currentTarget);
    const target = String(form.get('correctStatus') || '');
    if (!item || !target) { toast('Escolha a nova situação.'); return; }
    if (!(await confirmCorrection(item, target))) return;
    const button = $('#modalSubmit');
    button.disabled = true;
    button.innerHTML = '<span class="action-spinner" aria-hidden="true"></span> Salvando';
    try {
      await api('correctPieceStatus', { itemId: item.id, status: target,
        salePrice: form.get('correctSalePrice'), soldDate: form.get('correctSoldDate'),
        settledDate: form.get('correctSettledDate'), returnedDate: form.get('correctReturnedDate'),
        reason: form.get('correctReason') });
      button.textContent = '✓ Confirmado';
      $('#modal').close();
      await refresh(true);
      toast('Situação corrigida ✓');
    } catch (error) {
      toast(error.message || 'Não foi possível corrigir a situação.');
    } finally {
      button.disabled = false;
      button.textContent = 'Salvar correção';
    }
  }, true);

  const previousOpenModal = openModal;
  openModal = function (kind, id) {
    const result = previousOpenModal(kind, id);
    if (kind === 'supplier') {
      const typeLabel = $('#modalBody [name="pixType"]')?.closest('label')?.querySelector('span');
      const keyLabel = $('#modalBody [name="pixKey"]')?.closest('label')?.querySelector('span');
      if (typeLabel) typeLabel.textContent = 'Tipo de chave Pix (opcional)';
      if (keyLabel) keyLabel.textContent = 'Chave Pix (opcional)';
    }
    return result;
  };

  const activeCount = supplierId => state.items.filter(item => String(item.supplierId) === String(supplierId) && !['Devolvida', 'Já acertei'].includes(item.status)).length;
  const previousApi = api;
  let pendingCounts = null;
  api = async function (action, payload = {}) {
    const tracked = ['sellPiece', 'settlePieces', 'updateReturn', 'returnPieces', 'correctPieceStatus', 'deletePiece', 'updatePiece'].includes(action);
    const before = tracked && !pendingCounts
      ? new Map(state.suppliers.map(item => [String(item.id), activeCount(item.id)])) : null;
    const result = await previousApi(action, payload);
    if (before) pendingCounts = before;
    return result;
  };
  const previousRefresh = refresh;
  refresh = async function (...args) {
    const before = pendingCounts;
    pendingCounts = null;
    await previousRefresh(...args);
    if (!before) return;
    const ended = state.suppliers.find(item => before.get(String(item.id)) > 0 && activeCount(item.id) === 0);
    if (ended) showEmptySupplier(ended);
  };

  function showEmptySupplier(item) {
    let dialog = $('#emptySupplierDialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'emptySupplierDialog';
      dialog.className = 'correction-confirm-dialog';
      dialog.innerHTML = '<div class="correction-confirm-card"><div class="correction-confirm-icon success">✓</div><h2>Essa fornecedora não tem mais peças no brechó</h2><p id="emptySupplierName"></p><div class="correction-confirm-actions"><button type="button" class="secondary-button" id="emptySupplierOk">Tudo certo!</button><button type="button" class="primary-button" id="emptySupplierGo">Ir para a página da fornecedora</button></div></div>';
      document.body.append(dialog);
    }
    dialog.querySelector('#emptySupplierName').textContent = item.name;
    dialog.querySelector('#emptySupplierOk').onclick = () => dialog.close();
    dialog.querySelector('#emptySupplierGo').onclick = () => {
      dialog.close();
      $('#inventorySearch').value = '';
      $('#inventoryPrice').value = '';
      $('#inventorySupplier').value = item.name;
      activeStatus = 'Todos';
      renderInventory();
      go('estoque');
    };
    if (!dialog.open) dialog.showModal();
  }
})();
