(function () {
  const $ = selector => document.querySelector(selector);
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  let supplierSource = null;
  let supplierEntries = [];
  const entries = () => {
    if (supplierSource !== state.suppliers) {
      supplierSource = state.suppliers;
      supplierEntries = state.suppliers.filter(item => item.active !== false)
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    }
    return supplierEntries;
  };

  function attachDropdown(input, onChoose, { openOnFocus = true, requireText = false } = {}) {
    const box = document.createElement('div');
    box.className = 'supplier-search-box';
    input.before(box);
    box.append(input);
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'supplier-search-arrow';
    arrow.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    arrow.setAttribute('aria-label', 'Mostrar fornecedoras');
    const clearButton = document.createElement('button');
    clearButton.type = 'button';
    clearButton.className = 'supplier-search-clear';
    clearButton.textContent = '×';
    clearButton.setAttribute('aria-label', 'Limpar fornecedora');
    const list = document.createElement('div');
    list.className = 'supplier-search-options';
    list.hidden = true;
    box.append(arrow, clearButton, list);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    let shownSource = null;
    let optionButtons = [];
    const syncClear = () => { clearButton.hidden = !input.value; };
    const close = () => { list.hidden = true; box.classList.remove('is-open'); input.setAttribute('aria-expanded', 'false'); };
    const syncOptions = () => {
      if (shownSource === state.suppliers) return;
      shownSource = state.suppliers;
      list.replaceChildren();
      optionButtons = entries().map(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = item.name;
        button.addEventListener('mousedown', event => event.preventDefault());
        button.addEventListener('click', () => {
          input.value = item.name;
          syncClear();
          onChoose(item);
          input.focus({ preventScroll: true });
          close();
        });
        list.append(button);
        return button;
      });
    };
    const update = (all = false) => {
      syncClear();
      if (requireText && !all && !input.value.trim()) { close(); return; }
      syncOptions();
      const words = all ? [] : normalize(input.value).split(/\s+/).filter(Boolean);
      let count = 0;
      optionButtons.forEach(button => {
        const matches = words.every(word => normalize(button.textContent).includes(word));
        button.hidden = !matches || count >= 50;
        if (matches) count++;
      });
      let empty = list.querySelector('.supplier-search-empty');
      if (!empty) {
        empty = document.createElement('span');
        empty.className = 'supplier-search-empty';
        empty.textContent = 'Nenhuma fornecedora encontrada';
        list.append(empty);
      }
      empty.hidden = count > 0;
      list.hidden = false;
      box.classList.add('is-open');
      input.setAttribute('aria-expanded', 'true');
    };
    if (openOnFocus) input.addEventListener('focus', () => update(true));
    input.addEventListener('blur', () => setTimeout(close, 160));
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowDown') { event.preventDefault(); update(); optionButtons.find(button => !button.hidden)?.focus(); }
      if (event.key === 'Enter' && !list.hidden) {
        const first = optionButtons.find(button => !button.hidden);
        if (first) { event.preventDefault(); first.click(); }
      }
    });
    arrow.addEventListener('click', () => list.hidden ? (input.focus(), update(true)) : close());
    clearButton.addEventListener('click', () => {
      input.value = '';
      syncClear();
      close();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus({ preventScroll: true });
    });
    syncClear();
    return { update, close, syncClear, prime: syncOptions };
  }

  const inventoryInput = $('#inventorySupplier');
  let inventoryDrop;
  if (inventoryInput) {
    inventoryInput.removeAttribute('list');
    const oldField = inventoryInput.closest('label.supplier-filter');
    if (oldField) {
      const field = document.createElement('div');
      field.className = 'supplier-filter';
      const datalist = $('#inventorySupplierOptions');
      oldField.replaceWith(field);
      field.append(inventoryInput);
      if (datalist) field.append(datalist);
    }
    inventoryDrop = attachDropdown(inventoryInput, () => {
      inventoryInput.dispatchEvent(new Event('input', { bubbles: true }));
    }, { openOnFocus: false, requireText: true });
    window.brechoUpdateInventorySupplierOptions = () => inventoryDrop.update();
  }

  const nativeList = $('#listSupplier');
  if (nativeList) {
    const oldField = nativeList.closest('label');
    const field = document.createElement('div');
    field.className = 'field list-supplier-search-field';
    const caption = document.createElement('label');
    caption.htmlFor = 'listSupplierSearch';
    caption.textContent = 'Fornecedora';
    const input = document.createElement('input');
    input.id = 'listSupplierSearch';
    input.type = 'search';
    input.placeholder = 'Buscar fornecedora';
    input.autocomplete = 'off';
    oldField.replaceWith(field);
    field.append(caption, nativeList, input);
    const listDrop = attachDropdown(input, item => {
      nativeList.value = item.id;
      renderList();
    });
    input.addEventListener('input', () => listDrop.update());
    const previousList = renderList;
    renderList = function () {
      previousList();
      inventoryDrop?.prime();
      listDrop.prime();
      const selected = state.suppliers.find(item => String(item.id) === String(nativeList.value));
      input.value = selected?.name || '';
      listDrop.syncClear();
    };
  }

  const previousReports = renderReports;
  renderReports = function () {
    previousReports();
    const container = $('#supplierReport');
    const rows = [...container.children];
    const suppliers = entries();
    const month = $('#reportMonth')?.value || '';
    const ranked = suppliers.map((item, index) => ({
      item,
      row: rows[index],
      sales: state.items.filter(piece => String(piece.supplierId) === String(item.id)
        && piece.salePrice != null && monthMatches(piece, month))
        .reduce((total, piece) => total + Number(piece.salePrice || 0), 0),
    }));
    ranked.sort((a, b) => b.sales - a.sales || a.item.name.localeCompare(b.item.name, 'pt-BR'));
    container.replaceChildren(...ranked.map(entry => entry.row).filter(Boolean));
  };
  $('#reportMonth')?.addEventListener('change', event => {
    event.stopImmediatePropagation();
    renderReports();
  }, true);
})();
