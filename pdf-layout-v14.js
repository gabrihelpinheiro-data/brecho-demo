(function () {
  function plain(value) {
    return String(value ?? "")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/[–—]/g, "-")
      .replace(/[^\x20-\xFF]/g, "");
  }

  function escapePdf(value) {
    return plain(value).replace(/([\\()])/g, "\\$1");
  }

  function textWidth(value) {
    return [...String(value)].reduce((width, char) => {
      if (char === " ") return width + 2.8;
      if (/[ilI1.,'!:;|]/.test(char)) return width + 2.8;
      if (/[mwMW@%&]/.test(char)) return width + 8;
      if (/[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(char)) return width + 6.7;
      if (/[0-9]/.test(char)) return width + 5.6;
      return width + 5.1;
    }, 0);
  }

  function wrap(value, maxWidth = 400) {
    const words = plain(value).trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";

    for (let word of words) {
      while (textWidth(word) > maxWidth) {
        let cut = 1;
        while (
          cut < word.length &&
          textWidth(word.slice(0, cut + 1)) <= maxWidth
        ) {
          cut += 1;
        }
        if (line) {
          lines.push(line);
          line = "";
        }
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }

      const candidate = line ? `${line} ${word}` : word;
      if (!line || textWidth(candidate) <= maxWidth) line = candidate;
      else {
        lines.push(line);
        line = word;
      }
    }

    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  function formatMoney(value) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(Number(value) || 0);
  }

  function buildPdf(selectedSupplier, items) {
    const pageHeader = (first) =>
      first
        ? `0.16 0.15 0.14 rg
BT /F1 20 Tf 1 0 0 1 50 790 Tm (Brechó da Maria) Tj ET
BT /F1 13 Tf 1 0 0 1 50 762 Tm (${escapePdf(selectedSupplier.name)}) Tj ET
BT /F1 11 Tf 1 0 0 1 50 738 Tm (Total de peças em estoque: ${items.length}) Tj ET
0.95 0.93 0.90 rg 45 690 505 30 re f
0.2 0.2 0.2 rg
BT /F1 10 Tf 1 0 0 1 55 701 Tm (Peça) Tj ET
BT /F1 10 Tf 1 0 0 1 470 701 Tm (Valor) Tj ET
`
        : `0.16 0.15 0.14 rg
BT /F1 17 Tf 1 0 0 1 50 790 Tm (Brechó da Maria) Tj ET
BT /F1 11 Tf 1 0 0 1 50 766 Tm (${escapePdf(selectedSupplier.name)} - continuação) Tj ET
0.95 0.93 0.90 rg 45 730 505 26 re f
0.2 0.2 0.2 rg
BT /F1 10 Tf 1 0 0 1 55 739 Tm (Peça) Tj ET
BT /F1 10 Tf 1 0 0 1 470 739 Tm (Valor) Tj ET
`;

    const pages = [];
    const lineHeight = 13;
    const topGap = 11;
    const bottomGap = 6;
    let stream = pageHeader(true);
    let y = 670;

    for (const item of items) {
      const lines = wrap(item.name);
      if (y - (lines.length - 1) * lineHeight - bottomGap < 55) {
        pages.push(stream);
        stream = pageHeader(false);
        y = 710;
      }

      lines.forEach((line, index) => {
        stream += `BT /F1 10 Tf 1 0 0 1 55 ${y - index * lineHeight} Tm (${escapePdf(line)}) Tj ET\n`;
      });
      stream += `BT /F1 10 Tf 1 0 0 1 470 ${y} Tm (${escapePdf(formatMoney(item.price))}) Tj ET\n`;

      const separatorY =
        y - (lines.length - 1) * lineHeight - bottomGap;
      stream += `0.85 G 45 ${separatorY} m 550 ${separatorY} l S\n`;
      y = separatorY - topGap;
    }
    pages.push(stream);

    const fontId = 3 + pages.length * 2;
    const objects = Array(fontId + 1).fill(null);
    const pageIds = pages.map((_, index) => 3 + index * 2);
    objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;

    pages.forEach((content, index) => {
      const pageId = pageIds[index];
      const contentId = pageId + 1;
      objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`;
      objects[contentId] = `<< /Length ${content.length} >>\nstream\n${content}endstream`;
    });
    objects[fontId] =
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (let index = 1; index < objects.length; index += 1) {
      offsets[index] = pdf.length;
      pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
    }
    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let index = 1; index < objects.length; index += 1) {
      pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

    return new Uint8Array([...pdf].map((char) => char.charCodeAt(0) & 255));
  }

  function download() {
    const selectedSupplier = supplier(document.querySelector("#listSupplier").value);
    const items = listItems();
    const bytes = buildPdf(selectedSupplier, items);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([bytes], { type: "application/pdf" }),
    );
    link.download = `lista-${String(selectedSupplier.name || "fornecedora")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")}.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  if (typeof document !== "undefined") {
    document
      .getElementById("generatePdf")
      ?.addEventListener(
        "click",
        (event) => {
          event.stopImmediatePropagation();
          download();
        },
        true,
      );
  }

  if (typeof module !== "undefined") {
    module.exports = { buildPdf, wrap, textWidth };
  }
  if (typeof window !== "undefined") {
    window.brechoBuildListPdf = buildPdf;
  }
})();
