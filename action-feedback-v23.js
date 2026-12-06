(function () {
  const delay = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

  function ensureConfirmDialog() {
    let dialog = document.querySelector("#brechoConfirmDialog");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "brechoConfirmDialog";
    dialog.className = "brecho-confirm-dialog";
    dialog.innerHTML = `
      <div class="confirm-card">
        <div class="confirm-icon" id="confirmIcon">?</div>
        <h2 id="confirmTitle"></h2>
        <p id="confirmMessage"></p>
        <div class="confirm-actions">
          <button type="button" class="secondary-button" id="confirmCancel">Cancelar</button>
          <button type="button" class="primary-button" id="confirmAccept">Confirmar</button>
        </div>
      </div>`;
    document.body.appendChild(dialog);
    return dialog;
  }

  function askConfirmation({ title, message, danger = false, confirmLabel }) {
    const dialog = ensureConfirmDialog();
    const icon = dialog.querySelector("#confirmIcon");
    const accept = dialog.querySelector("#confirmAccept");
    icon.textContent = danger ? "!" : "✓";
    icon.classList.toggle("danger", danger);
    dialog.querySelector("#confirmTitle").textContent = title;
    dialog.querySelector("#confirmMessage").textContent = message;
    accept.textContent = confirmLabel || "Confirmar";
    accept.classList.toggle("danger-confirm", danger);

    return new Promise((resolve) => {
      const finish = (answer) => {
        accept.onclick = null;
        dialog.querySelector("#confirmCancel").onclick = null;
        dialog.oncancel = null;
        if (dialog.open) dialog.close();
        resolve(answer);
      };
      accept.onclick = () => finish(true);
      dialog.querySelector("#confirmCancel").onclick = () => finish(false);
      dialog.oncancel = (event) => {
        event.preventDefault();
        finish(false);
      };
      dialog.showModal();
    });
  }

  function beginLoading(button) {
    const previous = {
      html: button.innerHTML,
      disabled: button.disabled,
    };
    button.disabled = true;
    button.classList.add("is-processing");
    button.innerHTML = '<span class="action-spinner" aria-hidden="true"></span><span>Processando</span>';
    return previous;
  }

  function restoreButton(button, previous) {
    button.classList.remove("is-processing", "is-confirmed");
    button.innerHTML = previous.html;
    button.disabled = previous.disabled;
  }

  async function showSuccess(button) {
    button.classList.remove("is-processing");
    button.classList.add("is-confirmed");
    button.innerHTML = '<span class="action-check" aria-hidden="true">✓</span><span>Confirmado</span>';
    await delay(700);
  }

  function confirmationFor(action, item) {
    if (action === "delete") {
      return {
        title: "Excluir esta peça?",
        message: `“${item.name}” será excluída definitivamente. Esta ação não pode ser desfeita.`,
        danger: true,
        confirmLabel: "Sim, excluir",
      };
    }
    if (action === "settle") {
      return {
        title: "Confirmar o acerto?",
        message: `A peça “${item.name}” ficará marcada como já acertada.`,
        confirmLabel: "Confirmar acerto",
      };
    }
    if (action === "separate") {
      return {
        title: "Separar para devolução?",
        message: `A peça “${item.name}” ficará separada para ser devolvida.`,
        confirmLabel: "Separar peça",
      };
    }
    return {
      title: "Confirmar a devolução?",
      message: `A peça “${item.name}” ficará marcada como devolvida.`,
      confirmLabel: "Confirmar devolução",
    };
  }

  async function performPieceAction(button, action, id, closeModalAfter = false) {
    const item = state.items.find((piece) => String(piece.id) === String(id));
    if (!item) return;

    if (action === "sell") {
      if (closeModalAfter) document.querySelector("#modal")?.close();
      openModal("sell", id);
      return;
    }
    if (action === "edit") {
      openPieceView(id);
      document.querySelector("#modalBody [data-edit-piece]")?.click();
      return;
    }

    const confirmed = await askConfirmation(confirmationFor(action, item));
    if (!confirmed) return;
    const previous = beginLoading(button);
    try {
      if (action === "delete") {
        await api("deletePiece", { itemId: id });
      } else if (action === "settle") {
        await api("settlePieces", { itemIds: [id] });
      } else {
        await api("updateReturn", {
          itemId: id,
          status: action === "separate" ? "Separado pra devolução" : "Devolvida",
        });
      }
      await showSuccess(button);
      if (closeModalAfter) document.querySelector("#modal")?.close();
      await refresh(true);
      toast(action === "delete" ? "Peça excluída ✓" : "Situação atualizada ✓");
    } catch (error) {
      restoreButton(button, previous);
      toast(error.message);
    }
  }

  ["#inventoryRows", "#inventoryCards"].forEach((selector) => {
    document.querySelector(selector)?.addEventListener(
      "click",
      (event) => {
        const button = event.target.closest("[data-list-action]");
        if (!button || button.disabled) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        performPieceAction(
          button,
          button.dataset.listAction,
          button.dataset.pieceId,
        );
      },
      true,
    );
  });

  document.querySelector("#modalBody")?.addEventListener(
    "click",
    (event) => {
      const directButton = event.target.closest("[data-piece-action]");
      const deleteButton = event.target.closest("[data-delete-piece]");
      const button = directButton || deleteButton;
      if (!button || button.disabled) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      performPieceAction(
        button,
        deleteButton ? "delete" : directButton.dataset.pieceAction,
        deleteButton
          ? deleteButton.dataset.deletePiece
          : directButton.dataset.pieceId,
        true,
      );
    },
    true,
  );
})();
