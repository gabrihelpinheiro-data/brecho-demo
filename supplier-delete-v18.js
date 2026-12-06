(function () {
  if (typeof renderSuppliers !== "function") return;

  const originalRenderSuppliers = renderSuppliers;

  function replaceDeactivateButtons() {
    document
      .querySelectorAll("#supplierCards [data-remove-supplier]")
      .forEach((button) => {
        button.dataset.deleteSupplier = button.dataset.removeSupplier;
        delete button.dataset.removeSupplier;
        button.textContent = "Excluir";
        button.setAttribute(
          "aria-label",
          "Excluir fornecedora e todas as peças vinculadas",
        );
      });
  }

  renderSuppliers = function () {
    originalRenderSuppliers();
    replaceDeactivateButtons();
  };

  replaceDeactivateButtons();

  document.querySelector("#supplierCards")?.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete-supplier]");
    if (!button) return;

    const supplierId = button.dataset.deleteSupplier;
    const supplierItem = supplier(supplierId);
    const pieceCount = state.items.filter(
      (item) => String(item.supplierId) === String(supplierId),
    ).length;
    const pieceLabel = `${pieceCount} peça${pieceCount === 1 ? "" : "s"}`;
    const confirmed = confirm(
      `Excluir ${supplierItem.name} e ${pieceLabel}?\n\nA fornecedora e todas as peças vinculadas serão apagadas definitivamente. Essa ação não pode ser desfeita.`,
    );
    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Excluindo…";
    try {
      await api("deleteSupplier", { supplierId });
      await refresh(true);
      toast(`Fornecedora excluída com ${pieceLabel} ✓`);
    } catch (error) {
      toast(
        error.message === "UNKNOWN_ACTION"
          ? "Atualize o Apps Script para ativar a exclusão de fornecedoras."
          : error.message,
      );
      button.disabled = false;
      button.textContent = "Excluir";
    }
  });
})();
