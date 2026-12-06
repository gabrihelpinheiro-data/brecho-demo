(function () {
  if (typeof openModal !== 'function' || typeof renderSuppliers !== 'function') return;

  const digits = value => String(value || '').replace(/\D/g, '').slice(0, 11);
  const formatCpf = value => {
    const n = digits(value);
    return n.replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
  };
  const formatPhone = value => {
    const n = digits(value);
    if (n.length <= 2) return n ? `(${n}` : '';
    if (n.length <= 7) return `(${n.slice(0, 2)}) ${n.slice(2)}`;
    return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  };
  const normalizeKey = (type, value) => type === 'email' ? String(value || '').trim() : digits(value);
  const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const validCpf = value => {
    const number = digits(value);
    if (!/^\d{11}$/.test(number) || /^(\d)\1{10}$/.test(number)) return false;
    for (let length = 9; length <= 10; length++) {
      let sum = 0;
      for (let index = 0; index < length; index++) sum += Number(number[index]) * (length + 1 - index);
      const check = (sum * 10) % 11;
      if (Number(number[length]) !== (check === 10 ? 0 : check)) return false;
    }
    return true;
  };

  function updateKeyInput(preserve = false) {
    const type = document.querySelector('#modalBody [name="pixType"]')?.value || '';
    const input = document.querySelector('#modalBody [name="pixKey"]');
    if (!input) return;
    input.setCustomValidity('');
    const old = preserve ? input.value : '';
    input.type = type === 'email' ? 'email' : 'text';
    input.inputMode = type === 'email' ? 'email' : 'numeric';
    input.maxLength = type === 'email' ? 254 : type === 'cpf' ? 14 : 15;
    input.placeholder = { cpf: '000.000.000-00', phone: '(00) 00000-0000', email: 'nome@exemplo.com' }[type] || 'Selecione o tipo de chave';
    input.disabled = !type;
    input.required = !!type;
    input.autocomplete = type === 'email' ? 'email' : 'off';
    input.value = type === 'cpf' ? formatCpf(old) : type === 'phone' ? formatPhone(old) : old;
  }

  const originalOpenModal = openModal;
  openModal = function (kind, id) {
    originalOpenModal(kind, id);
    if (kind !== 'supplier') return;
    const s = id ? supplier(id) : null;
    if (s) {
      document.querySelector('#modalTitle').textContent = 'Informações da fornecedora';
      document.querySelector('#modalSubtitle').textContent = 'Consulte e edite os dados desta fornecedora.';
    }
    const body = document.querySelector('#modalBody');
    const typeField = document.createElement('label');
    typeField.className = 'field';
    typeField.innerHTML = '<span>Tipo de chave Pix</span><select name="pixType"><option value="">Sem chave Pix</option><option value="cpf">CPF</option><option value="email">E-mail</option><option value="phone">Telefone</option></select>';
    const keyField = document.createElement('label');
    keyField.className = 'field';
    keyField.innerHTML = '<span>Chave Pix</span><input name="pixKey" aria-label="Chave Pix" disabled>';
    body.append(typeField, keyField);
    typeField.querySelector('select').value = s?.pixType || '';
    keyField.querySelector('input').value = s?.pixKey || '';
    updateKeyInput(true);
    const phoneInput = body.querySelector('[name="supplierPhone"]');
    if (phoneInput) {
      phoneInput.type = 'tel';
      phoneInput.inputMode = 'numeric';
      phoneInput.maxLength = 15;
      phoneInput.placeholder = '(00) 00000-0000';
      phoneInput.value = formatPhone(phoneInput.value);
    }
  };

  document.querySelector('#modalBody')?.addEventListener('change', event => {
    if (event.target.name === 'pixType') updateKeyInput();
  });
  document.querySelector('#modalBody')?.addEventListener('input', event => {
    if (event.target.name === 'supplierPhone') {
      event.target.value = formatPhone(event.target.value);
      event.target.setCustomValidity('');
      return;
    }
    if (event.target.name !== 'pixKey') return;
    event.target.setCustomValidity('');
    const type = document.querySelector('#modalBody [name="pixType"]')?.value;
    if (type === 'cpf') event.target.value = formatCpf(event.target.value);
    if (type === 'phone') event.target.value = formatPhone(event.target.value);
  });

  document.querySelector('#modalForm')?.addEventListener('submit', async event => {
    const form = event.currentTarget;
    if (form.dataset.kind !== 'supplier') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const values = new FormData(form);
    const pixType = String(values.get('pixType') || '');
    const pixKey = normalizeKey(pixType, values.get('pixKey'));
    const keyInput = form.elements.namedItem('pixKey');
    const phoneInput = form.elements.namedItem('supplierPhone');
    const phone = digits(values.get('supplierPhone'));
    if (phone && phone.length !== 11) {
      phoneInput.setCustomValidity('Digite os 11 números do telefone.');
      phoneInput.reportValidity();
      return;
    }
    phoneInput.setCustomValidity('');
    if (pixType && state.pixSupported !== true) {
      toast('Atualize o Apps Script antes de cadastrar uma chave Pix.');
      return;
    }
    if (pixType && ((pixType === 'email' && !validEmail(pixKey)) || (pixType === 'phone' && pixKey.length !== 11) || (pixType === 'cpf' && !validCpf(pixKey)))) {
      keyInput.setCustomValidity(pixType === 'email' ? 'Digite um e-mail válido.' : pixType === 'cpf' ? 'CPF inválido. Confira os 11 números.' : 'Digite exatamente 11 números.');
      keyInput.reportValidity();
      return;
    }
    keyInput.setCustomValidity('');
    const old = form.dataset.id ? supplier(form.dataset.id) : {};
    const payload = { ...old, id: old.id, name: String(values.get('supplierName') || '').trim(),
      percent: Number(values.get('supplierPercent') ?? 30), phone,
      notes: values.get('supplierNotes') || '', active: true, pixType, pixKey };
    const button = document.querySelector('#modalSubmit');
    button.disabled = true;
    button.textContent = 'Salvando…';
    try {
      const result = await api('saveSupplier', { supplier: payload });
      await refresh(true);
      const saved = state.suppliers.find(item => String(item.id) === String(result.supplier?.id));
      if (!saved || (state.pixSupported === true &&
          (saved.pixType !== pixType || String(saved.pixKey || '') !== pixKey))) {
        throw new Error('Atualize o Apps Script para salvar a chave Pix na planilha.');
      }
      document.querySelector('#modal').close();
      if (addDraft) {
        addDraft.supplierId = saved.id;
        openModal('add');
      } else toast('Fornecedora salva ✓');
    } catch (error) {
      toast(error.message || 'Não foi possível salvar.');
    } finally {
      button.disabled = false;
      button.textContent = old.id ? 'Salvar alterações' : 'Criar fornecedora';
    }
  }, true);

  const originalRenderSuppliers = renderSuppliers;
  renderSuppliers = function () {
    originalRenderSuppliers();
    document.querySelectorAll('#supplierCards [data-edit-supplier]').forEach(button => {
      button.textContent = 'Ver informações';
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'small-button supplier-copy-pix';
      copy.textContent = 'Copiar chave Pix';
      copy.dataset.copyPix = button.dataset.editSupplier;
      copy.disabled = !supplier(button.dataset.editSupplier).pixKey;
      copy.title = copy.disabled ? 'Nenhuma chave Pix cadastrada' : 'Copiar chave Pix';
      button.after(copy);
    });
  };

  document.querySelector('#supplierCards')?.addEventListener('click', async event => {
    const button = event.target.closest('[data-copy-pix]');
    if (!button) return;
    event.stopImmediatePropagation();
    const item = supplier(button.dataset.copyPix);
    const key = normalizeKey(item.pixType, item.pixKey);
    if (!key) return;
    try {
      await navigator.clipboard.writeText(key);
      toast('Chave Pix copiada ✓');
    } catch (_) {
      toast('Não foi possível copiar a chave Pix.');
    }
  }, true);
})();
