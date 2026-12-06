(function () {
  if (typeof renderInventory !== "function") return;

  const normalize = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const terms = (value) => normalize(value).split(/\s+/).filter(Boolean);

  let showActions = true;
  try {
    showActions = localStorage.getItem("brecho_show_inventory_actions") !== "false";
  } catch (_) {}

  const orderSelect = document.querySelector("#inventoryOrder");
  if (orderSelect && !document.querySelector("#showInventoryActions")) {
    const toggle = document.createElement("label");
    toggle.className = "show-actions-toggle";
    toggle.innerHTML = `<input id="showInventoryActions" type="checkbox" ${showActions ? "checked" : ""}><span>Mostrar ações</span>`;
    orderSelect.insertAdjacentElement("afterend", toggle);
    toggle.querySelector("input").addEventListener("change", (event) => {
      showActions = event.currentTarget.checked;
      try {
        localStorage.setItem(
          "brecho_show_inventory_actions",
          String(showActions),
        );
      } catch (_) {}
      renderInventory();
    });
  }

  const tableHead = document.querySelector("#page-estoque table thead tr");
  if (tableHead) {
    tableHead.innerHTML =
      "<th>Peça</th><th>Fornecedora</th><th>Venda</th><th>Situação</th>";
  }

  function actionButton(item, action, label, enabled, style) {
    const explanation = enabled
      ? ""
      : ' title="Esta ação não está disponível para a situação atual"';
    return `<button type="button" class="inventory-action ${style || ""}" data-list-action="${action}" data-piece-id="${item.id}" ${enabled ? "" : "disabled"}${explanation}>${label}</button>`;
  }

  function allActionButtons(item) {
    const inStock = item.status === "Em estoque";
    const awaitingSettlement = item.status === "Vendida e não acertada";
    const separated = item.status === "Separado pra devolução";
    return `<div class="inventory-actions inventory-actions-below">
      ${actionButton(item, "sell", "Vender", inStock, "primary")}
      ${actionButton(item, "settle", "Acertar", awaitingSettlement, "primary")}
      ${actionButton(item, "separate", "Separar", inStock)}
      ${actionButton(item, "return", "Devolver", inStock || separated)}
      ${actionButton(item, "edit", "Editar", true)}
      ${actionButton(item, "delete", "Excluir", true, "danger")}
    </div>`;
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
          `<option value="${status}" ${status === activeStatus ? "selected" : ""}>${status === "Todos" ? "Situação da peça" : status}</option>`,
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
          (item) => `<tr class="inventory-main-row">
              <td><strong>${item.name}</strong></td>
              <td>${supplier(item.supplierId).name}</td>
              <td>${money.format(item.salePrice || item.price || 0)}</td>
              <td>${badge(item.status)}</td>
            </tr>
            ${
              showActions
                ? `<tr class="inventory-action-row"><td colspan="4">${allActionButtons(item)}</td></tr>`
                : ""
            }`,
        )
        .join("") ||
      '<tr><td colspan="4" class="empty">Nenhuma peça encontrada.</td></tr>';

    document.querySelector("#inventoryCards").innerHTML =
      items
        .map(
          (item) => `<article class="stock-card inventory-card-actions">
            <div class="stock-card-head"><div><h3>${item.name}</h3><p>${supplier(item.supplierId).name}</p></div>${badge(item.status)}</div>
            <div class="stock-card-foot"><span>Valor da peça</span><strong>${money.format(item.salePrice || item.price || 0)}</strong></div>
            ${showActions ? allActionButtons(item) : ""}
          </article>`,
        )
        .join("") || '<div class="empty">Nenhuma peça encontrada.</div>';
  };
})();
