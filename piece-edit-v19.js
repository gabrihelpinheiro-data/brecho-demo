(function () {
  if (
    typeof openModal !== "function" ||
    typeof openPieceView !== "function" ||
    typeof api !== "function" ||
    typeof refresh !== "function"
  ) {
    return;
  }

  const originalOpenModal = openModal;
  const originalOpenPieceView = openPieceView;

  function activeSuppliers() {
    return state.suppliers
      .filter((supplierItem) => supplierItem.active !== false)
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }

  function openPieceEditor(id) {
    const item = state.items.find(
      (piece) => String(piece.id) === String(id),
    );
    if (!item) return;

    const form = document.querySelector("#modalForm");
    const body = document.querySelector("#modalBody");
    form.dataset.kind = "editPiece";
    form.dataset.id = item.id;
    document.querySelector("#modalEyebrow").textContent = "Brechó da Maria";
    document.querySelector("#modalTitle").textContent = "Editar peça";
    document.querySelector("#modalSubtitle").textContent =
      "Altere os dados e salve na planilha.";
    document.querySelector("#modalSubmit").textContent = "Salvar alterações";

    body.innerHTML = `
      <label class="field wide">
        <span>Descrição da peça</span>
        <input name="editName" required>
      </label>
      <label class="field wide">
        <span>Fornecedora</span>
        <select name="editSupplierId" required>
          ${activeSuppliers()
            .map(
              (supplierItem) =>
                `<option value="${supplierItem.id}">${supplierItem.name}</option>`,
            )
            .join("")}
        </select>
      </label>
      <label class="field ${item.salePrice != null ? "" : "wide"}">
        <span>Valor da peça</span>
        <input name="editPrice" type="number" min="0" step="0.01" required>
      </label>
      ${
        item.salePrice != null
          ? `<label class="field">
              <span>Valor da venda</span>
              <input name="editSalePrice" type="number" min="0" step="0.01" required>
            </label>`
          : ""
      }
    `;

    body.querySelector('[name="editName"]').value = item.name || "";
    body.querySelector('[name="editSupplierId"]').value = item.supplierId || "";
    body.querySelector('[name="editPrice"]').value = Number(item.price || 0);
    const salePriceInput = body.querySelector('[name="editSalePrice"]');
    if (salePriceInput) salePriceInput.value = Number(item.salePrice || 0);
    document.querySelector("#modal").showModal();
  }

  openModal = function (kind, id) {
    originalOpenModal(kind, id);
    if (kind === "add") {
      const priceInput = document.querySelector(
        '#modalForm [name="price"]',
      );
      if (priceInput) priceInput.placeholder = "0,00";
    }
  };

  openPieceView = function (id) {
    originalOpenPieceView(id);
    const deleteRow = document.querySelector("#modalBody .delete-piece-row");
    if (!deleteRow) return;
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "secondary-button";
    editButton.dataset.editPiece = id;
    editButton.textContent = "Editar peça";
    deleteRow.insertAdjacentElement("beforebegin", editButton);
  };

  document.querySelector("#modalBody")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-edit-piece]");
    if (!button) return;
    document.querySelector("#modal").close();
    openPieceEditor(button.dataset.editPiece);
  });

  document.querySelector("#modalForm")?.addEventListener(
    "submit",
    async (event) => {
      const form = event.currentTarget;
      if (form.dataset.kind !== "editPiece") return;

      event.preventDefault();
      event.stopImmediatePropagation();
      const data = new FormData(form);
      const submit = document.querySelector("#modalSubmit");
      submit.disabled = true;
      submit.textContent = "Salvando…";

      const item = {
        id: form.dataset.id,
        name: data.get("editName"),
        supplierId: data.get("editSupplierId"),
        price: Number(data.get("editPrice")),
      };
      if (form.querySelector('[name="editSalePrice"]')) {
        item.salePrice = Number(data.get("editSalePrice"));
      }

      try {
        await api("updatePiece", { item });
        document.querySelector("#modal").close();
        await refresh(true);
        toast("Peça atualizada ✓");
      } catch (error) {
        toast(
          error.message === "UNKNOWN_ACTION"
            ? "Atualize o Apps Script para ativar a edição de peças."
            : error.message,
        );
      } finally {
        submit.disabled = false;
        submit.textContent = "Salvar alterações";
      }
    },
    true,
  );
})();
