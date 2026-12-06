(function () {
  if (typeof openModal !== "function" || typeof renderInventory !== "function") return;

  const previousOpenModal = openModal;
  const previousOpenReturnModal = openReturnModal;
  const normalize = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const terms = (value) => normalize(value).split(/\s+/).filter(Boolean);
  const includesTerms = (value, query) => {
    const text = normalize(value);
    return terms(query).every((term) => text.includes(term));
  };

  let batchDefaultSupplierId = "";

  function supplierEntries(filter) {
    return state.suppliers
      .filter((supplierItem) => supplierItem.active !== false)
      .filter(filter || (() => true))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      .map((supplierItem) => ({
        id: String(supplierItem.id),
        label: supplierItem.name,
      }));
  }

  function createCombo({
    entries,
    inputName,
    hiddenName,
    placeholder,
    initialId,
    required = true,
    onInput,
    onSelect,
  }) {
    const root = document.createElement("div");
    root.className = "search-combo";
    const input = document.createElement("input");
    input.type = "search";
    input.name = inputName || "";
    input.placeholder = placeholder;
    input.autocomplete = "off";
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "false");
    if (required) input.required = true;
    const hidden = document.createElement("input");
    hidden.type = "hidden";
    hidden.name = hiddenName || "";
    const list = document.createElement("div");
    list.className = "combo-options";
    list.hidden = true;
    root.append(input, hidden, list);

    let currentEntries = entries || [];

    const choose = (entry, notify = true) => {
      input.value = entry?.label || "";
      hidden.value = entry?.id || "";
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      if (notify) onSelect?.(entry || null);
    };

    const render = () => {
      const filtered = currentEntries.filter((entry) =>
        includesTerms(entry.label, input.value),
      );
      list.innerHTML = "";
      filtered.slice(0, 40).forEach((entry) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "combo-option";
        button.textContent = entry.label;
        button.addEventListener("mousedown", (event) => {
          event.preventDefault();
          choose(entry);
        });
        list.appendChild(button);
      });
      if (!filtered.length) {
        const empty = document.createElement("span");
        empty.className = "combo-empty";
        empty.textContent = "Nenhuma opção encontrada";
        list.appendChild(empty);
      }
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      return filtered;
    };

    input.addEventListener("focus", render);
    input.addEventListener("input", () => {
      const exact = currentEntries.find(
        (entry) => normalize(entry.label) === normalize(input.value),
      );
      hidden.value = exact?.id || "";
      const filtered = render();
      onInput?.(input.value, exact || null, filtered);
    });
    input.addEventListener("blur", () => {
      setTimeout(() => {
        list.hidden = true;
        input.setAttribute("aria-expanded", "false");
      }, 120);
    });

    const initial = currentEntries.find(
      (entry) => String(entry.id) === String(initialId),
    );
    if (initial) choose(initial, false);

    return {
      root,
      input,
      hidden,
      list,
      choose,
      setEntries(nextEntries, preferredId) {
        currentEntries = nextEntries || [];
        const preferred = currentEntries.find(
          (entry) => String(entry.id) === String(preferredId),
        );
        if (preferred) choose(preferred, false);
        else choose(null, false);
      },
    };
  }

  function replaceSelectWithCombo(select, entries, options = {}) {
    if (!select) return null;
    const label = select.closest("label");
    const initialId = options.initialId || select.value;
    label?.querySelector(".inline-lookup")?.remove();
    const combo = createCombo({
      entries,
      inputName: options.inputName,
      hiddenName: select.name,
      placeholder: options.placeholder || "Digite para pesquisar",
      initialId,
      required: options.required !== false,
      onSelect: options.onSelect,
    });
    select.replaceWith(combo.root);
    return combo;
  }

  function convertCurrentSupplierField(kind) {
    if (kind === "add") {
      replaceSelectWithCombo(
        document.querySelector('#modalForm select[name="supplierId"]'),
        supplierEntries(),
        {
          inputName: "supplierLookup",
          placeholder: "Digite o nome da fornecedora",
        },
      );
    }
    if (kind === "settle") {
      const entries = supplierEntries((supplierItem) =>
        state.items.some(
          (item) =>
            String(item.supplierId) === String(supplierItem.id) &&
            item.status === "Vendida e não acertada",
        ),
      );
      replaceSelectWithCombo(
        document.querySelector('#modalForm select[name="settleSupplier"]'),
        entries,
        {
          inputName: "settleSupplierLookup",
          placeholder: "Digite o nome da fornecedora",
          onSelect: () => renderSettleChoices(),
        },
      );
      renderSettleChoices();
    }
  }

  function renderSellV21(initialId) {
    const available = state.items.filter((item) => item.status === "Em estoque");
    const body = document.querySelector("#modalBody");
    if (!available.length) return;
    body.innerHTML = `
      <label class="field wide" id="sellSupplierField"><span>Fornecedora</span></label>
      <label class="field wide" id="sellPieceField"><span>Peça vendida</span></label>
      <label class="field"><span>Valor da venda</span><input name="salePrice" type="number" min="0" step="0.01" required></label>
      <label class="field"><span>Cliente (opcional)</span><input name="buyer" placeholder="Nome da cliente"></label>`;

    let selectedSupplierId = "";
    const pieceEntries = () =>
      available
        .filter(
          (item) =>
            !selectedSupplierId ||
            String(item.supplierId) === String(selectedSupplierId),
        )
        .map((item) => ({
          id: String(item.id),
          label: `${item.name} — ${supplier(item.supplierId).name}`,
        }));
    let pieceCombo;
    const supplierCombo = createCombo({
      entries: supplierEntries((supplierItem) =>
        available.some(
          (item) => String(item.supplierId) === String(supplierItem.id),
        ),
      ),
      inputName: "sellSupplierLookup",
      hiddenName: "sellSupplierId",
      placeholder: "Digite o nome da fornecedora (opcional)",
      required: false,
      onSelect: (entry) => {
        selectedSupplierId = entry?.id || "";
        pieceCombo?.setEntries(pieceEntries());
      },
      onInput: (value, exact) => {
        selectedSupplierId = exact?.id || "";
        pieceCombo?.setEntries(
          available
            .filter((item) =>
              includesTerms(supplier(item.supplierId).name, value),
            )
            .map((item) => ({
              id: String(item.id),
              label: `${item.name} — ${supplier(item.supplierId).name}`,
            })),
        );
      },
    });
    document.querySelector("#sellSupplierField").appendChild(supplierCombo.root);

    pieceCombo = createCombo({
      entries: pieceEntries(),
      inputName: "sellPieceLookup",
      hiddenName: "itemId",
      placeholder: "Digite qualquer palavra da descrição",
      initialId,
      onSelect: (entry) => {
        const item = available.find(
          (piece) => String(piece.id) === String(entry?.id),
        );
        document.querySelector('[name="salePrice"]').value = Number(
          item?.price || 0,
        );
      },
    });
    document.querySelector("#sellPieceField").appendChild(pieceCombo.root);
    if (initialId) {
      const initial = available.find(
        (item) => String(item.id) === String(initialId),
      );
      if (initial) {
        pieceCombo.choose(
          {
            id: String(initial.id),
            label: `${initial.name} — ${supplier(initial.supplierId).name}`,
          },
          true,
        );
      }
    }
  }

  function renderReturnV21() {
    const eligible = state.items.filter((item) =>
      ["Em estoque", "Separado pra devolução"].includes(item.status),
    );
    const supplierList = supplierEntries((supplierItem) =>
      eligible.some(
        (item) => String(item.supplierId) === String(supplierItem.id),
      ),
    );
    const body = document.querySelector("#modalBody");
    const form = document.querySelector("#modalForm");
    form.dataset.kind = "return";
    form.dataset.id = "";
    document.querySelector("#modalEyebrow").textContent = "Brechó da Maria";
    document.querySelector("#modalTitle").textContent =
      "Separar pra devolução ou devolver";
    document.querySelector("#modalSubtitle").textContent =
      "Digite para encontrar a fornecedora e a peça.";
    document.querySelector("#modalSubmit").textContent = "Atualizar situação";
    if (!supplierList.length) {
      body.innerHTML = '<div class="empty wide">Não há peças disponíveis.</div>';
      document.querySelector("#modal").showModal();
      return;
    }
    body.innerHTML = `
      <label class="field wide" id="returnSupplierField"><span>Fornecedora</span></label>
      <label class="field wide" id="returnPieceField"><span>Peça</span></label>
      <label class="field wide"><span>Nova situação</span><select name="returnStatus"><option value="Separado pra devolução">Separado pra devolução</option><option value="Devolvida">Devolvida</option></select></label>`;

    let pieceCombo;
    const supplierCombo = createCombo({
      entries: supplierList,
      inputName: "returnSupplierLookup",
      hiddenName: "returnSupplier",
      placeholder: "Digite o nome da fornecedora",
      onSelect: (entry) => {
        pieceCombo.setEntries(
          eligible
            .filter(
              (item) => String(item.supplierId) === String(entry?.id || ""),
            )
            .map((item) => ({ id: String(item.id), label: item.name })),
        );
      },
    });
    document.querySelector("#returnSupplierField").appendChild(supplierCombo.root);
    pieceCombo = createCombo({
      entries: [],
      inputName: "returnPieceLookup",
      hiddenName: "itemId",
      placeholder: "Digite qualquer palavra da descrição",
    });
    document.querySelector("#returnPieceField").appendChild(pieceCombo.root);
    document.querySelector("#modal").showModal();
  }

  openModal = function (kind, id) {
    previousOpenModal(kind, id);
    if (kind === "add" || kind === "settle") convertCurrentSupplierField(kind);
    if (kind === "sell") renderSellV21(id);
  };

  openReturnModal = function () {
    renderReturnV21();
  };

  document.querySelector("#modalBody")?.addEventListener(
    "click",
    (event) => {
      if (!event.target.closest("#openBatchAdd")) return;
      batchDefaultSupplierId =
        document.querySelector('#modalForm [name="supplierId"]')?.value || "";
    },
    true,
  );

  document.querySelector("#modalBody")?.addEventListener("click", (event) => {
    if (!event.target.closest("#openBatchAdd")) return;
    const select = document.querySelector(
      '#modalForm select[name="batchSupplierId"]',
    );
    replaceSelectWithCombo(select, supplierEntries(), {
      inputName: "batchSupplierLookup",
      placeholder: "Digite o nome da fornecedora",
      initialId: batchDefaultSupplierId,
    });
  });

  document.querySelector("#modalForm")?.addEventListener(
    "submit",
    (event) => {
      const requiredByKind = {
        add: [["supplierId", "Escolha uma fornecedora nas opções exibidas."]],
        sell: [["itemId", "Escolha uma peça nas opções exibidas."]],
        settle: [["settleSupplier", "Escolha uma fornecedora nas opções exibidas."]],
        return: [
          ["returnSupplier", "Escolha uma fornecedora nas opções exibidas."],
          ["itemId", "Escolha uma peça nas opções exibidas."],
        ],
        addBatch: [["batchSupplierId", "Escolha uma fornecedora nas opções exibidas."]],
      };
      const checks = requiredByKind[event.currentTarget.dataset.kind] || [];
      const missing = checks.find(
        ([name]) => !event.currentTarget.elements[name]?.value,
      );
      if (!missing) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      toast(missing[1]);
    },
    true,
  );

  function inventoryActionButtons(item) {
    const buttons = [];
    if (item.status === "Em estoque") {
      buttons.push(["sell", "Vender", "primary"]);
      buttons.push(["separate", "Separar", ""]);
      buttons.push(["return", "Devolver", ""]);
    }
    if (item.status === "Vendida e não acertada") {
      buttons.push(["settle", "Acertar", "primary"]);
    }
    if (item.status === "Separado pra devolução") {
      buttons.push(["return", "Devolver", "primary"]);
    }
    buttons.push(["edit", "Editar", ""]);
    buttons.push(["delete", "Excluir", "danger"]);
    return `<div class="inventory-actions">${buttons
      .map(
        ([action, label, style]) =>
          `<button type="button" class="inventory-action ${style}" data-list-action="${action}" data-piece-id="${item.id}">${label}</button>`,
      )
      .join("")}</div>`;
  }

  renderInventory = function () {
    const searchTerms = terms(document.querySelector("#inventorySearch")?.value);
    const supplierTerms = terms(
      document.querySelector("#inventorySupplier")?.value,
    );
    const priceText = String(
      document.querySelector("#inventoryPrice")?.value || "",
    )
      .replace(",", ".")
      .trim();
    const order = document.querySelector("#inventoryOrder")?.value || "newest";
    document.querySelector("#inventoryStatus").innerHTML = [
      "Todos",
      ...STATUSES,
    ]
      .map(
        (status) =>
          `<option ${status === activeStatus ? "selected" : ""}>${status}</option>`,
      )
      .join("");
    document.querySelector("#inventorySupplierOptions").innerHTML = state.suppliers
      .filter((supplierItem) => supplierItem.active !== false)
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      .map((supplierItem) => `<option value="${supplierItem.name}"></option>`)
      .join("");

    const filteredBase = state.items.filter((item) => {
      const itemPrice = String(Number(item.salePrice || item.price || 0));
      const supplierName = supplier(item.supplierId).name;
      return (
        supplierTerms.every((term) => normalize(supplierName).includes(term)) &&
        (!priceText || itemPrice.includes(priceText)) &&
        searchTerms.every((term) =>
          normalize(`${item.name} ${supplierName}`).includes(term),
        )
      );
    });
    document.querySelector("#statusChips").innerHTML = ["Todos", ...STATUSES]
      .map((status) => {
        const count =
          status === "Todos"
            ? filteredBase.length
            : filteredBase.filter((item) => item.status === status).length;
        return `<button class="chip ${status === activeStatus ? "active" : ""}" data-status="${status}">${status} (${count})</button>`;
      })
      .join("");
    const sorter = {
      newest: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
      oldest: (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0),
      priceAsc: (a, b) =>
        Number(a.salePrice || a.price || 0) - Number(b.salePrice || b.price || 0),
      priceDesc: (a, b) =>
        Number(b.salePrice || b.price || 0) - Number(a.salePrice || a.price || 0),
      nameAsc: (a, b) => String(a.name).localeCompare(String(b.name), "pt-BR"),
    }[order];
    const items = filteredBase
      .filter((item) => activeStatus === "Todos" || item.status === activeStatus)
      .sort(sorter);
    document.querySelector("#inventoryRows").innerHTML =
      items
        .map(
          (item) => `<tr>
            <td><strong>${item.name}</strong></td>
            <td>${supplier(item.supplierId).name}</td>
            <td>${money.format(item.salePrice || item.price || 0)}</td>
            <td>${money.format(repasse(item))}</td>
            <td>${badge(item.status)}</td>
            <td>${inventoryActionButtons(item)}</td>
          </tr>`,
        )
        .join("") ||
      '<tr><td colspan="6" class="empty">Nenhuma peça encontrada.</td></tr>';
    document.querySelector("#inventoryCards").innerHTML =
      items
        .map(
          (item) => `<article class="stock-card inventory-card-actions">
            <div class="stock-card-head"><div><h3>${item.name}</h3><p>${supplier(item.supplierId).name}</p></div>${badge(item.status)}</div>
            <div class="stock-card-foot"><span>Repasse ${money.format(repasse(item))}</span><strong>${money.format(item.salePrice || item.price || 0)}</strong></div>
            ${inventoryActionButtons(item)}
          </article>`,
        )
        .join("") || '<div class="empty">Nenhuma peça encontrada.</div>';
  };

  async function runInventoryAction(button) {
    const action = button.dataset.listAction;
    const id = button.dataset.pieceId;
    const item = state.items.find((piece) => String(piece.id) === String(id));
    if (!item) return;
    if (action === "sell") {
      openModal("sell", id);
      return;
    }
    if (action === "edit") {
      openPieceView(id);
      document.querySelector("#modalBody [data-edit-piece]")?.click();
      return;
    }
    if (action === "delete") {
      if (!confirm(`Excluir “${item.name}”? Esta ação não pode ser desfeita.`)) return;
      button.disabled = true;
      try {
        await api("deletePiece", { itemId: id });
        await refresh(true);
        toast("Peça excluída ✓");
      } catch (error) {
        toast(error.message);
        button.disabled = false;
      }
      return;
    }
    const question =
      action === "settle"
        ? `Confirmar o acerto de “${item.name}”?`
        : action === "separate"
          ? `Separar “${item.name}” para devolução?`
          : `Confirmar a devolução de “${item.name}”?`;
    if (!confirm(question)) return;
    button.disabled = true;
    try {
      if (action === "settle") {
        await api("settlePieces", { itemIds: [id] });
      } else {
        await api("updateReturn", {
          itemId: id,
          status: action === "separate" ? "Separado pra devolução" : "Devolvida",
        });
      }
      await refresh(true);
      toast("Situação atualizada ✓");
    } catch (error) {
      toast(error.message);
      button.disabled = false;
    }
  }

  ["#inventoryRows", "#inventoryCards"].forEach((selector) => {
    document.querySelector(selector)?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-list-action]");
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      runInventoryAction(button);
    });
  });

  const inventoryHeading = document.querySelector(
    "#page-estoque table thead th:last-child",
  );
  if (inventoryHeading) inventoryHeading.textContent = "Ações";
})();
