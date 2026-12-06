(function () {
  if (
    typeof api !== "function" ||
    typeof refresh !== "function" ||
    typeof openModal !== "function"
  ) {
    return;
  }

  const normalize = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

  let pendingSupplier = null;
  const originalApi = api;
  const originalRefresh = refresh;
  const originalOpenModal = openModal;

  api = async function (action, payload = {}) {
    if (action !== "saveSupplier" || !payload?.supplier) {
      return originalApi(action, payload);
    }

    const isNewSupplier = !payload.supplier.id;
    const result = await originalApi(action, payload);

    if (isNewSupplier) {
      result.supplier = {
        ...payload.supplier,
        ...(result.supplier || {}),
      };
      pendingSupplier = {
        id: result.supplier.id,
        name: result.supplier.name,
        result,
      };
    }
    return result;
  };

  refresh = async function (...args) {
    await originalRefresh(...args);
    if (!pendingSupplier) return;

    const expected = pendingSupplier;
    pendingSupplier = null;
    const saved = state.suppliers.find(
      (supplierItem) =>
        (expected.id &&
          String(supplierItem.id) === String(expected.id)) ||
        normalize(supplierItem.name) === normalize(expected.name),
    );
    if (!saved) {
      throw new Error(
        "A fornecedora não apareceu na planilha. Tente salvar novamente.",
      );
    }
    expected.result.supplier = { ...expected.result.supplier, ...saved };
  };

  openModal = function (kind, id) {
    const hadAddDraft = Boolean(addDraft);
    const filterName = document.querySelector("#inventorySupplier")?.value;
    const filteredSupplier = state.suppliers.find(
      (supplierItem) =>
        supplierItem.active !== false &&
        normalize(supplierItem.name) === normalize(filterName),
    );

    originalOpenModal(kind, id);

    if (kind === "add" && !hadAddDraft && filteredSupplier) {
      const supplierSelect = document.querySelector(
        '#modalForm [name="supplierId"]',
      );
      if (supplierSelect) supplierSelect.value = filteredSupplier.id;
    }
  };
})();
