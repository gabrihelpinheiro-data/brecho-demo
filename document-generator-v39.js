(function () {
  const pdfLib = typeof window !== 'undefined' ? window.PDFLib : require('./pdf-lib.min.js');

  async function joinPdf(listBytes, contractBytes) {
    const output = await pdfLib.PDFDocument.create();
    for (const bytes of [listBytes, contractBytes]) {
      const source = await pdfLib.PDFDocument.load(bytes);
      const pages = await output.copyPages(source, source.getPageIndices());
      pages.forEach(page => output.addPage(page));
    }
    output.setTitle('Brechó da Maria - Lista de Peças e contrato');
    return output.save();
  }

  if (typeof module !== 'undefined') module.exports = { joinPdf };
  if (typeof document === 'undefined') return;

  const $ = selector => document.querySelector(selector);
  const page = $('#page-gerar-lista');
  if (!page) return;
  let previewBytes = null;
  let previewKey = '';
  let previewUrl = null;
  let lastSupplierId = '';
  let previewTicket = 0;
  const mode = () => $('input[name="documentMode"]:checked')?.value || 'list';
  const currentSupplier = () => state.suppliers.find(item => String(item.id) === String($('#listSupplier')?.value)) || null;
  const localToday = () => {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  };

  function formatCpf(value) {
    const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
    return digits.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, '$1-$2');
  }
  function formatPhone(value) {
    const digits = String(value || '').replace(/\D/g, '');
    return digits.length === 11 ? `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}` : String(value || '');
  }
  function fields() {
    return {
      supplierCpf: $('#contractSupplierCpf').value,
      supplierContact: $('#contractSupplierContact').value,
      shopCpf: $('#contractShopCpf').value,
      shopContact: $('#contractShopContact').value,
      date: $('#contractDate').value,
    };
  }
  function key() {
    return JSON.stringify({ supplierId: currentSupplier()?.id, fields: fields() });
  }
  function invalidatePreview() {
    previewBytes = null;
    previewKey = '';
    const frame = $('#contractPreviewFrame');
    frame.hidden = true;
    $('#contractPreviewOpen').hidden = true;
    $('#contractPreviewStatus').hidden = false;
    $('#contractPreviewStatus').textContent = 'Dados alterados. Clique em “Atualizar prévia” para conferir o contrato.';
  }

  function supplierChanged() {
    const selected = currentSupplier();
    if (!selected) return;
    $('#contractSupplierName').textContent = selected.name;
    $('#contractSupplierPercent').textContent = `${selected.percent}%`;
    if (String(selected.id) === lastSupplierId) return;
    lastSupplierId = String(selected.id);
    $('#contractSupplierCpf').value = selected.pixType === 'cpf' ? formatCpf(selected.pixKey) : '';
    $('#contractSupplierContact').value = formatPhone(selected.phone);
    invalidatePreview();
  }

  function updateMode() {
    const current = mode();
    page.dataset.documentMode = current;
    $('#contractArea').hidden = current === 'list';
    $('#generatePdf').textContent = current === 'list' ? 'Baixar lista em PDF' : current === 'contract' ? 'Baixar contrato em PDF' : 'Baixar lista e contrato';
    $('#generatePdf').disabled = current !== 'list' && state.contractPdfV39 !== true;
    if (current !== 'list') renderPreview();
  }

  async function requestContract() {
    const selected = currentSupplier();
    if (!selected) throw new Error('Escolha uma fornecedora.');
    const response = await api('createContractPdf', { supplierId: selected.id, fields: fields() });
    if (!response.base64) throw new Error('O contrato não foi retornado.');
    const binary = atob(response.base64);
    return Uint8Array.from(binary, character => character.charCodeAt(0));
  }

  async function renderPreview() {
    const ticket = ++previewTicket;
    if (mode() === 'list') return;
    if (state.contractPdfV39 !== true) {
      $('#contractPreviewStatus').hidden = false;
      $('#contractPreviewStatus').textContent = 'Atualize o Apps Script para gerar o contrato.';
      return;
    }
    if (!currentSupplier()) return;
    if (previewBytes && previewKey === key() && !$('#contractPreviewFrame').hidden) return;
    $('#contractPreviewStatus').hidden = false;
    $('#contractPreviewStatus').textContent = 'Preparando a pré-visualização…';
    try {
      const snapshot = key();
      const bytes = previewBytes && previewKey === snapshot ? previewBytes : await requestContract();
      if (ticket !== previewTicket || snapshot !== key()) return;
      previewBytes = bytes;
      previewKey = snapshot;
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      $('#contractPreviewFrame').src = `${url}#toolbar=0`;
      $('#contractPreviewFrame').hidden = false;
      $('#contractPreviewOpen').href = url;
      $('#contractPreviewOpen').hidden = false;
      $('#contractPreviewStatus').hidden = true;
      if (previewUrl) setTimeout(() => URL.revokeObjectURL(previewUrl), 1200);
      previewUrl = url;
    } catch (error) {
      $('#contractPreviewFrame').hidden = true;
      $('#contractPreviewOpen').hidden = true;
      $('#contractPreviewStatus').hidden = false;
      $('#contractPreviewStatus').textContent = `Não foi possível gerar a prévia: ${error.message}`;
    }
  }

  async function download() {
    const selected = currentSupplier();
    if (!selected) return toast('Escolha uma fornecedora.');
    const current = mode();
    if (current !== 'list' && state.contractPdfV39 !== true) return toast('Atualize o Apps Script antes de gerar o contrato.');
    const button = $('#generatePdf');
    button.disabled = true;
    button.textContent = 'Gerando PDF…';
    try {
      const listBytes = current !== 'contract' ? window.brechoBuildListPdf(selected, listItems()) : null;
      const contractBytes = current !== 'list'
        ? previewBytes && previewKey === key() ? previewBytes : await requestContract()
        : null;
      if (contractBytes) { previewBytes = contractBytes; previewKey = key(); }
      const bytes = current === 'both' ? await joinPdf(listBytes, contractBytes) : current === 'list' ? listBytes : contractBytes;
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      const slug = selected.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      link.download = `${current === 'both' ? 'lista-e-contrato' : current === 'contract' ? 'contrato' : 'lista'}-${slug}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast('PDF pronto ✓');
    } catch (error) {
      toast(`Não foi possível gerar o PDF: ${error.message}`);
    } finally {
      updateMode();
    }
  }

  const previousGo = go;
  go = function (target) {
    previousGo(target);
    if (target === 'gerar-lista') $('#pageTitle').textContent = 'Gerar lista/contrato';
  };
  const previousRenderList = renderList;
  renderList = function () {
    previousRenderList();
    supplierChanged();
    updateMode();
  };
  $('#contractDate').value = localToday();
  $('#documentMode').addEventListener('change', updateMode);
  $('#contractArea').addEventListener('input', event => {
    if (event.target.id === 'contractSupplierCpf') event.target.value = formatCpf(event.target.value);
    invalidatePreview();
  });
  $('#contractPreviewRefresh').addEventListener('click', renderPreview);
  document.addEventListener('click', event => {
    if (!event.target.closest('#generatePdf')) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    download();
  }, true);
  updateMode();
})();
