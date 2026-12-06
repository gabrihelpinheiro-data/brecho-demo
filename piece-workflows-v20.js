(function () {
  if (typeof openModal !== "function" || typeof openPieceView !== "function") return;

  const originalOpenModal = openModal;
  const originalOpenPieceView = openPieceView;
  const originalOpenReturnModal = openReturnModal;

  const normalize = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const terms = (value) => normalize(value).split(/\s+/).filter(Boolean);
  const matches = (value, search) => {
    const haystack = normalize(value);
    return terms(search).every((term) => haystack.includes(term));
  };

  function setSelectOptions(select, entries, preferredValue) {
    select.innerHTML = "";
    entries.forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.appendChild(option);
    });
    if (entries.some(([value]) => String(value) === String(preferredValue))) {
      select.value = preferredValue;
    }
  }

  function addFilterForSelect(select, entries, placeholder, onChange) {
    if (!select || select.dataset.hasTypedFilter) return null;
    select.dataset.hasTypedFilter = "true";
    const input = document.createElement("input");
    input.type = "search";
    input.className = "inline-lookup";
    input.placeholder = placeholder;
    input.autocomplete = "off";
    select.insertAdjacentElement("beforebegin", input);
    const initialValue = select.value;

    const filter = () => {
      const filtered = entries.filter(([, label]) => matches(label, input.value));
      const previous = select.value || initialValue;
      setSelectOptions(select, filtered, previous);
      if (!filtered.some(([value]) => String(value) === String(previous))) {
        select.value = filtered[0]?.[0] || "";
      }
      onChange?.(select.value);
    };
    input.addEventListener("input", filter);
    return input;
  }

  function activeSupplierEntries() {
    return state.suppliers
      .filter((supplierItem) => supplierItem.active !== false)
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      .map((supplierItem) => [supplierItem.id, supplierItem.name]);
  }

  function enhanceAddModal() {
    const select = document.querySelector('#modalForm [name="supplierId"]');
    addFilterForSelect(
      select,
      activeSupplierEntries(),
      "Digite o nome da fornecedora",
    );
    const picker = document.querySelector("#modalBody .supplier-picker");
    if (picker && !picker.querySelector("#openBatchAdd")) {
      const button = document.createElement("button");
      button.type = "button";
      button.id = "openBatchAdd";
      button.className = "small-button";
      button.textContent = "＋ Adicionar em lote";
      picker.appendChild(button);
    }
  }

  function renderEnhancedSell(initialId) {
    const available = state.items.filter((item) => item.status === "Em estoque");
    const body = document.querySelector("#modalBody");
    document.querySelector("#modalForm").dataset.kind = "sell";
    document.querySelector("#modalTitle").textContent = "Registrar venda";
    document.querySelector("#modalSubtitle").textContent =
      "Filtre pela fornecedora e pesquise qualquer palavra da descrição.";
    document.querySelector("#modalSubmit").textContent = "Registrar venda";
    if (!available.length) {
      body.innerHTML = '<div class="empty wide">Não há peça disponível para vender.</div>';
      return;
    }

    body.innerHTML = `
      <label class="field wide"><span>Filtrar por fornecedora</span><input name="sellSupplierSearch" type="search" placeholder="Digite parte do nome" autocomplete="off"></label>
      <label class="field wide"><span>Pesquisar peça</span><input name="sellPieceSearch" type="search" placeholder="Digite qualquer palavra da descrição" autocomplete="off"></label>
      <label class="field wide"><span>Peça vendida</span><select name="itemId" class="piece-result-select" size="6" required></select></label>
      <label class="field"><span>Valor da venda</span><input name="salePrice" type="number" min="0" step="0.01" required></label>
      <label class="field"><span>Cliente (opcional)</span><input name="buyer" placeholder="Nome da cliente"></label>
      <div class="calculation">O repasse será calculado automaticamente.</div>`;

    const supplierSearch = body.querySelector('[name="sellSupplierSearch"]');
    const pieceSearch = body.querySelector('[name="sellPieceSearch"]');
    const itemSelect = body.querySelector('[name="itemId"]');
    const salePrice = body.querySelector('[name="salePrice"]');

    const updatePrice = () => {
      const selected = available.find(
        (item) => String(item.id) === String(itemSelect.value),
      );
      salePrice.value = Number(selected?.price || 0);
    };
    const filter = () => {
      const filtered = available.filter(
        (item) =>
          matches(supplier(item.supplierId).name, supplierSearch.value) &&
          matches(item.name, pieceSearch.value),
      );
      setSelectOptions(
        itemSelect,
        filtered.map((item) => [
          item.id,
          `${item.name} — ${supplier(item.supplierId).name}`,
        ]),
        initialId || itemSelect.value,
      );
      updatePrice();
    };
    supplierSearch.addEventListener("input", filter);
    pieceSearch.addEventListener("input", filter);
    itemSelect.addEventListener("change", updatePrice);
    filter();
  }

  function enhanceSettleModal() {
    const select = document.querySelector('#modalForm [name="settleSupplier"]');
    if (!select) return;
    const entries = state.suppliers
      .filter((supplierItem) =>
        state.items.some(
          (item) =>
            item.supplierId === supplierItem.id &&
            item.status === "Vendida e não acertada",
        ),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      .map((supplierItem) => [supplierItem.id, supplierItem.name]);
    addFilterForSelect(
      select,
      entries,
      "Digite o nome da fornecedora",
      () => renderSettleChoices(),
    );
  }

  function renderEnhancedReturn() {
    const eligibleItems = state.items.filter((item) =>
      ["Em estoque", "Separado pra devolução"].includes(item.status),
    );
    const suppliers = state.suppliers
      .filter((supplierItem) =>
        eligibleItems.some((item) => item.supplierId === supplierItem.id),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const body = document.querySelector("#modalBody");
    document.querySelector("#modalForm").dataset.kind = "return";
    document.querySelector("#modalForm").dataset.id = "";
    document.querySelector("#modalEyebrow").textContent = "Brechó da Maria";
    document.querySelector("#modalTitle").textContent =
      "Separar pra devolução ou devolver";
    document.querySelector("#modalSubtitle").textContent =
      "Pesquise a fornecedora e depois a peça.";
    document.querySelector("#modalSubmit").textContent = "Atualizar situação";
    if (!suppliers.length) {
      body.innerHTML = '<div class="empty wide">Não há peças disponíveis.</div>';
      document.querySelector("#modal").showModal();
      return;
    }

    body.innerHTML = `
      <label class="field wide"><span>Pesquisar fornecedora</span><input name="returnSupplierSearch" type="search" placeholder="Digite parte do nome" autocomplete="off"></label>
      <label class="field wide"><span>Fornecedora</span><select name="returnSupplier" required></select></label>
      <label class="field wide"><span>Pesquisar peça</span><input name="returnPieceSearch" type="search" placeholder="Digite qualquer palavra da descrição" autocomplete="off"></label>
      <label class="field wide"><span>Peça</span><select name="itemId" class="piece-result-select" size="5" required></select></label>
      <label class="field wide"><span>Nova situação</span><select name="returnStatus"><option value="Separado pra devolução">Separado pra devolução</option><option value="Devolvida">Devolvida</option></select></label>`;

    const supplierSearch = body.querySelector('[name="returnSupplierSearch"]');
    const supplierSelect = body.querySelector('[name="returnSupplier"]');
    const pieceSearch = body.querySelector('[name="returnPieceSearch"]');
    const itemSelect = body.querySelector('[name="itemId"]');
    const supplierEntries = suppliers.map((supplierItem) => [
      supplierItem.id,
      supplierItem.name,
    ]);

    const updatePieces = () => {
      const filtered = eligibleItems.filter(
        (item) =>
          String(item.supplierId) === String(supplierSelect.value) &&
          matches(item.name, pieceSearch.value),
      );
      setSelectOptions(
        itemSelect,
        filtered.map((item) => [item.id, item.name]),
        itemSelect.value,
      );
    };
    const updateSuppliers = () => {
      const filtered = supplierEntries.filter(([, name]) =>
        matches(name, supplierSearch.value),
      );
      const previous = supplierSelect.value;
      setSelectOptions(supplierSelect, filtered, previous);
      updatePieces();
    };
    supplierSearch.addEventListener("input", updateSuppliers);
    supplierSelect.addEventListener("change", updatePieces);
    pieceSearch.addEventListener("input", updatePieces);
    updateSuppliers();
    document.querySelector("#modal").showModal();
  }

  function batchRow(number) {
    const row = document.createElement("div");
    row.className = "batch-piece-row";
    row.innerHTML = `
      <label class="field"><span>Descrição da peça ${number}</span><input name="batchName" required placeholder="Descrição"></label>
      <label class="field batch-price"><span>Valor</span><input name="batchPrice" type="number" min="0" step="0.01" required placeholder="0,00"></label>
      <button type="button" class="batch-remove" aria-label="Remover esta peça">×</button>`;
    return row;
  }

  function renumberBatchRows() {
    document.querySelectorAll("#batchRows .batch-piece-row").forEach((row, index) => {
      row.querySelector(".field span").textContent = `Descrição da peça ${index + 1}`;
      row.querySelector(".batch-remove").hidden = index === 0;
    });
  }

  function openBatchAdd() {
    const body = document.querySelector("#modalBody");
    document.querySelector("#modalForm").dataset.kind = "addBatch";
    document.querySelector("#modalTitle").textContent = "Adicionar peças em lote";
    document.querySelector("#modalSubtitle").textContent =
      "Cadastre várias peças para a mesma fornecedora.";
    document.querySelector("#modalSubmit").textContent = "Adicionar todas";
    body.innerHTML = `
      <div class="wide batch-supplier">
        <label class="field wide"><span>Fornecedora</span><select name="batchSupplierId" required></select></label>
      </div>
      <div class="wide batch-rows" id="batchRows"></div>
      <button class="secondary-button wide" type="button" id="addBatchRow">＋ Outra peça</button>`;
    const supplierSelect = body.querySelector('[name="batchSupplierId"]');
    const supplierEntries = activeSupplierEntries();
    setSelectOptions(supplierSelect, supplierEntries);
    addFilterForSelect(
      supplierSelect,
      supplierEntries,
      "Digite o nome da fornecedora",
    );
    const rows = body.querySelector("#batchRows");
    rows.append(batchRow(1), batchRow(2), batchRow(3));
    renumberBatchRows();
  }

  function openDirectSell(id) {
    originalOpenModal("sell");
    renderEnhancedSell(id);
    document.querySelector("#modal").showModal();
  }

  openModal = function (kind, id) {
    originalOpenModal(kind, id);
    if (kind === "add") enhanceAddModal();
    if (kind === "sell") renderEnhancedSell(id);
    if (kind === "settle") enhanceSettleModal();
  };

  openReturnModal = function () {
    renderEnhancedReturn();
  };

  openPieceView = function (id) {
    originalOpenPieceView(id);
    const item = state.items.find((piece) => String(piece.id) === String(id));
    if (!item) return;
    const editButton = document.querySelector("#modalBody [data-edit-piece]");
    const actions = document.createElement("div");
    actions.className = "wide piece-actions-v20";
    if (item.status === "Em estoque") {
      actions.innerHTML += `<button type="button" class="primary-button" data-piece-action="sell" data-piece-id="${item.id}">Vender</button>`;
      actions.innerHTML += `<button type="button" class="secondary-button" data-piece-action="separate" data-piece-id="${item.id}">Separar pra devolução</button>`;
      actions.innerHTML += `<button type="button" class="secondary-button" data-piece-action="return" data-piece-id="${item.id}">Devolver</button>`;
    }
    if (item.status === "Vendida e não acertada") {
      actions.innerHTML += `<button type="button" class="primary-button" data-piece-action="settle" data-piece-id="${item.id}">Acertar</button>`;
    }
    if (item.status === "Separado pra devolução") {
      actions.innerHTML += `<button type="button" class="primary-button" data-piece-action="return" data-piece-id="${item.id}">Devolver</button>`;
    }
    if (actions.children.length) {
      (editButton || document.querySelector("#modalBody .delete-piece-row"))
        ?.insertAdjacentElement("beforebegin", actions);
    }
  };

  document.querySelector("#modalBody")?.addEventListener("click", async (event) => {
    if (event.target.closest("#openBatchAdd")) {
      openBatchAdd();
      return;
    }
    if (event.target.closest("#addBatchRow")) {
      const rows = document.querySelector("#batchRows");
      rows.appendChild(batchRow(rows.children.length + 1));
      renumberBatchRows();
      return;
    }
    const remove = event.target.closest(".batch-remove");
    if (remove) {
      remove.closest(".batch-piece-row")?.remove();
      renumberBatchRows();
      return;
    }

    const actionButton = event.target.closest("[data-piece-action]");
    if (!actionButton) return;
    const id = actionButton.dataset.pieceId;
    const item = state.items.find((piece) => String(piece.id) === String(id));
    if (!item) return;

    if (actionButton.dataset.pieceAction === "sell") {
      document.querySelector("#modal").close();
      openDirectSell(id);
      return;
    }

    const action = actionButton.dataset.pieceAction;
    const prompt =
      action === "settle"
        ? `Confirmar o acerto da peça “${item.name}”?`
        : action === "separate"
          ? `Separar “${item.name}” para devolução?`
          : `Confirmar a devolução de “${item.name}”?`;
    if (!confirm(prompt)) return;
    actionButton.disabled = true;
    try {
      if (action === "settle") {
        await api("settlePieces", { itemIds: [id] });
      } else {
        await api("updateReturn", {
          itemId: id,
          status: action === "separate" ? "Separado pra devolução" : "Devolvida",
        });
      }
      document.querySelector("#modal").close();
      await refresh(true);
      toast("Situação atualizada ✓");
    } catch (error) {
      toast(error.message);
      actionButton.disabled = false;
    }
  });

  document.querySelector("#modalForm")?.addEventListener(
    "submit",
    async (event) => {
      const form = event.currentTarget;
      if (form.dataset.kind !== "addBatch") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const data = new FormData(form);
      if (!data.get("batchSupplierId")) {
        toast("Escolha uma fornecedora nas opções exibidas.");
        return;
      }
      const names = data.getAll("batchName");
      const prices = data.getAll("batchPrice");
      const items = names
        .map((name, index) => ({
          name: String(name).trim(),
          price: Number(prices[index]),
          supplierId: data.get("batchSupplierId"),
        }))
        .filter((item) => item.name);
      if (!items.length) {
        toast("Adicione pelo menos uma peça.");
        return;
      }
      const submit = document.querySelector("#modalSubmit");
      submit.disabled = true;
      submit.textContent = "Adicionando…";
      try {
        await api("addPiecesBatch", { items });
        document.querySelector("#modal").close();
        await refresh(true);
        toast(`${items.length} peças adicionadas ✓`);
      } catch (error) {
        toast(
          error.message === "UNKNOWN_ACTION"
            ? "Atualize o Apps Script para ativar o cadastro em lote."
            : error.message,
        );
      } finally {
        submit.disabled = false;
        submit.textContent = "Adicionar todas";
      }
    },
    true,
  );
})();
