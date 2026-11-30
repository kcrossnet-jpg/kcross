import { CartItem, OrderRecord, Product } from '../types/store';
import { formatOrderDate, getOrderStageLabel, resolveOrderItemsWithCatalog } from './storeLogic';

export function sanitizePdfText(raw: string): string {
  if (!raw) return '';
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[×✕]/g, 'x')
    .replace(/[·•]/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfLiteral(text: string): string {
  return sanitizePdfText(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function formatPdfINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rs. ${safe.toLocaleString('en-IN')}`;
}

export function getOrderPdfFilename(orderNumber: string): string {
  const clean =
    (orderNumber || 'ORDER')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'ORDER';
  return `kcross-order-${clean}.pdf`;
}

function wrapWords(text: string, maxChars: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [''];
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += maxChars) {
        lines.push(word.slice(i, i + maxChars));
      }
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

interface PdfPageBuilder {
  cmds: string[];
  addText: (
    x: number,
    y: number,
    text: string,
    opts?: {
      font?: 'F1' | 'F2';
      size?: number;
      color?: [number, number, number];
      align?: 'left' | 'right';
    }
  ) => void;
  addRect: (
    x: number,
    y: number,
    w: number,
    h: number,
    fillColor?: [number, number, number],
    strokeColor?: [number, number, number],
    lineWidth?: number
  ) => void;
  addLine: (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color?: [number, number, number],
    lineWidth?: number
  ) => void;
}

function createPageBuilder(): PdfPageBuilder {
  const cmds: string[] = [];

  const fmtNum = (n: number) => n.toFixed(2);
  const fmtRgb = ([r, g, b]: [number, number, number]) =>
    `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;

  return {
    cmds,
    addText(x, y, text, opts = {}) {
      const font = opts.font ?? 'F1';
      const size = opts.size ?? 10;
      const color = opts.color ?? [28, 22, 19];
      const safe = escapePdfLiteral(text);
      let drawX = x;
      if (opts.align === 'right') {
        // Approximate Helvetica average glyph width (~0.52 * size; bold ~0.55 * size)
        const charFactor = font === 'F2' ? 0.55 : 0.51;
        const estWidth = sanitizePdfText(text).length * size * charFactor;
        drawX = Math.max(40, x - estWidth);
      }
      cmds.push(
        `BT /${font} ${fmtNum(size)} Tf ${fmtRgb(color)} rg 1 0 0 1 ${fmtNum(drawX)} ${fmtNum(y)} Tm (${safe}) Tj ET`
      );
    },
    addRect(x, y, w, h, fillColor, strokeColor, lineWidth = 0.75) {
      cmds.push('q');
      if (fillColor) {
        cmds.push(`${fmtRgb(fillColor)} rg`);
      }
      if (strokeColor) {
        cmds.push(`${fmtNum(lineWidth)} w ${fmtRgb(strokeColor)} RG`);
      }
      cmds.push(`${fmtNum(x)} ${fmtNum(y)} ${fmtNum(w)} ${fmtNum(h)} re`);
      if (fillColor && strokeColor) {
        cmds.push('B');
      } else if (fillColor) {
        cmds.push('f');
      } else {
        cmds.push('S');
      }
      cmds.push('Q');
    },
    addLine(x1, y1, x2, y2, color = [234, 225, 216], lineWidth = 0.75) {
      cmds.push(
        `q ${fmtNum(lineWidth)} w ${fmtRgb(color)} RG ${fmtNum(x1)} ${fmtNum(y1)} m ${fmtNum(x2)} ${fmtNum(y2)} l S Q`
      );
    },
  };
}

export function buildOrderPdfBytes(
  order: OrderRecord,
  catalog: Product[] = []
): Uint8Array {
  const PAGE_W = 595;
  const PAGE_H = 842;
  const MARGIN = 42;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const RIGHT_X = PAGE_W - MARGIN;

  const ESPRESSO: [number, number, number] = [28, 22, 19];
  const TERRACOTTA: [number, number, number] = [194, 65, 12];
  const MUTED: [number, number, number] = [110, 96, 88];
  const WARM_BG: [number, number, number] = [252, 249, 245];
  const BORDER: [number, number, number] = [234, 225, 216];
  const FOREST: [number, number, number] = [30, 70, 42];
  const WHITE: [number, number, number] = [255, 255, 255];

  const resolvedItems: CartItem[] = resolveOrderItemsWithCatalog(order.items, catalog);
  const stageLabel = getOrderStageLabel(order.status);
  const placedFormatted = formatOrderDate(order.placedAt);

  const pages: PdfPageBuilder[] = [];
  let page = createPageBuilder();
  pages.push(page);

  const drawHeaderBanner = (p: PdfPageBuilder, pageIndex: number) => {
    p.addRect(0, PAGE_H - 96, PAGE_W, 96, ESPRESSO);
    p.addRect(0, PAGE_H - 100, PAGE_W, 4, TERRACOTTA);

    p.addText(MARGIN, PAGE_H - 42, 'kcross india store', {
      font: 'F2',
      size: 20,
      color: WHITE,
    });
    p.addText(
      MARGIN,
      PAGE_H - 60,
      'kcrossindia.store  -  Beauty, Skincare, Salon Haircare & Fragrance',
      {
        font: 'F1',
        size: 9,
        color: [221, 211, 204],
      }
    );
    p.addText(MARGIN, PAGE_H - 76, 'Support: kcross.net@gmail.com  -  100% Authentic Direct Sourcing', {
      font: 'F1',
      size: 8.5,
      color: [221, 211, 204],
    });

    p.addText(RIGHT_X, PAGE_H - 42, 'ORDER RECEIPT', {
      font: 'F2',
      size: 13,
      color: [253, 186, 116],
      align: 'right',
    });
    p.addText(RIGHT_X, PAGE_H - 59, `Order #${order.orderNumber}`, {
      font: 'F2',
      size: 11,
      color: WHITE,
      align: 'right',
    });
    p.addText(
      RIGHT_X,
      PAGE_H - 76,
      pageIndex > 1 ? `Page ${pageIndex}` : `Stage: ${stageLabel}`,
      {
        font: 'F1',
        size: 9,
        color: [221, 211, 204],
        align: 'right',
      }
    );
  };

  drawHeaderBanner(page, 1);

  let y = PAGE_H - 122;

  // Order Metadata + Delivery Details Box
  const addressLines = wrapWords(
    [order.address, [order.city, order.pinCode].filter(Boolean).join(' - ')].filter(Boolean).join(', '),
    44
  );
  const deliveryEstLines = wrapWords(order.estimatedDelivery || '2-4 working days', 42);
  const metaBoxH = Math.max(96, 56 + addressLines.length * 13 + deliveryEstLines.length * 12);

  page.addRect(MARGIN, y - metaBoxH, CONTENT_W, metaBoxH, WARM_BG, BORDER, 0.8);

  const leftColX = MARGIN + 14;
  const rightColX = MARGIN + CONTENT_W / 2 + 10;

  page.addText(leftColX, y - 18, 'CUSTOMER & DELIVERY ADDRESS', {
    font: 'F2',
    size: 8.5,
    color: TERRACOTTA,
  });
  page.addText(leftColX, y - 34, order.customerName || 'kcross india store Customer', {
    font: 'F2',
    size: 10.5,
    color: ESPRESSO,
  });
  if (order.email) {
    page.addText(leftColX, y - 48, order.email, {
      font: 'F1',
      size: 9,
      color: MUTED,
    });
  }
  let addrY = y - (order.email ? 62 : 48);
  for (const line of addressLines) {
    page.addText(leftColX, addrY, line, {
      font: 'F1',
      size: 9,
      color: ESPRESSO,
    });
    addrY -= 13;
  }

  page.addText(rightColX, y - 18, 'ORDER & PAYMENT SUMMARY', {
    font: 'F2',
    size: 8.5,
    color: TERRACOTTA,
  });
  page.addText(rightColX, y - 34, `Order Date: ${placedFormatted}`, {
    font: 'F1',
    size: 9.5,
    color: ESPRESSO,
  });
  page.addText(
    rightColX,
    y - 48,
    `Payment: ${order.paymentLabel || order.paymentMethod}`,
    {
      font: 'F1',
      size: 9.5,
      color: ESPRESSO,
    }
  );
  let payY = y - 62;
  if (order.paymentRef || order.razorpayPaymentId) {
    page.addText(
      rightColX,
      payY,
      `Ref: ${order.razorpayPaymentId || order.paymentRef}`,
      {
        font: 'F1',
        size: 8.5,
        color: MUTED,
      }
    );
    payY -= 13;
  }
  if (order.razorpayOrderId) {
    page.addText(rightColX, payY, `Gateway Order: ${order.razorpayOrderId}`, {
      font: 'F1',
      size: 8.5,
      color: MUTED,
    });
    payY -= 13;
  }
  for (const estLine of deliveryEstLines) {
    page.addText(rightColX, payY, estLine, {
      font: 'F1',
      size: 8.5,
      color: FOREST,
    });
    payY -= 12;
  }

  y -= metaBoxH + 22;

  const drawItemsHeader = (p: PdfPageBuilder, topY: number) => {
    p.addText(MARGIN, topY + 8, 'ITEMS ORDERED', {
      font: 'F2',
      size: 9,
      color: TERRACOTTA,
    });
    p.addRect(MARGIN, topY - 22, CONTENT_W, 22, ESPRESSO);
    p.addText(MARGIN + 10, topY - 14, 'PRODUCT & VARIANT', {
      font: 'F2',
      size: 8.5,
      color: WHITE,
    });
    p.addText(MARGIN + 318, topY - 14, 'QTY', {
      font: 'F2',
      size: 8.5,
      color: WHITE,
    });
    p.addText(MARGIN + 408, topY - 14, 'UNIT', {
      font: 'F2',
      size: 8.5,
      color: WHITE,
      align: 'right',
    });
    p.addText(RIGHT_X - 10, topY - 14, 'AMOUNT', {
      font: 'F2',
      size: 8.5,
      color: WHITE,
      align: 'right',
    });
    return topY - 22;
  };

  y = drawItemsHeader(page, y);

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < 86) {
      page = createPageBuilder();
      pages.push(page);
      drawHeaderBanner(page, pages.length);
      y = PAGE_H - 128;
      y = drawItemsHeader(page, y);
    }
  };

  for (let i = 0; i < resolvedItems.length; i += 1) {
    const item = resolvedItems[i];
    const titleLines = wrapWords(`${item.brand} - ${item.name}`, 48);
    const variantLines = wrapWords(`Variant: ${item.variantLabel || 'Standard'}`, 48);
    const rowH = Math.max(36, 14 + titleLines.length * 12 + variantLines.length * 11);

    ensureSpace(rowH);

    if (i % 2 === 1) {
      page.addRect(MARGIN, y - rowH, CONTENT_W, rowH, WARM_BG);
    }
    page.addLine(MARGIN, y - rowH, RIGHT_X, y - rowH, BORDER, 0.5);

    let lineY = y - 14;
    for (const tLine of titleLines) {
      page.addText(MARGIN + 10, lineY, tLine, {
        font: 'F2',
        size: 9.5,
        color: ESPRESSO,
      });
      lineY -= 12;
    }
    for (const vLine of variantLines) {
      page.addText(MARGIN + 10, lineY, vLine, {
        font: 'F1',
        size: 8.5,
        color: MUTED,
      });
      lineY -= 11;
    }

    const qty = Math.max(1, Number(item.quantity) || 1);
    const unitPrice = Number(item.price) || 0;
    const lineTotal = unitPrice * qty;

    page.addText(MARGIN + 324, y - 16, String(qty), {
      font: 'F2',
      size: 9.5,
      color: ESPRESSO,
    });
    page.addText(
      MARGIN + 408,
      y - 16,
      unitPrice > 0 ? formatPdfINR(unitPrice) : '-',
      {
        font: 'F1',
        size: 9,
        color: MUTED,
        align: 'right',
      }
    );
    page.addText(
      RIGHT_X - 10,
      y - 16,
      lineTotal > 0 ? formatPdfINR(lineTotal) : 'Included',
      {
        font: 'F2',
        size: 9.5,
        color: ESPRESSO,
        align: 'right',
      }
    );

    y -= rowH;
  }

  // Totals Summary Card
  const summaryH = order.couponDiscount > 0 ? 114 : 96;
  if (y - summaryH - 48 < 60) {
    page = createPageBuilder();
    pages.push(page);
    drawHeaderBanner(page, pages.length);
    y = PAGE_H - 130;
  }

  y -= 16;
  const summaryW = 248;
  const summaryX = RIGHT_X - summaryW;
  page.addRect(summaryX, y - summaryH, summaryW, summaryH, WARM_BG, BORDER, 0.8);

  let sy = y - 20;
  page.addText(summaryX + 14, sy, 'Subtotal', {
    font: 'F1',
    size: 9.5,
    color: MUTED,
  });
  page.addText(RIGHT_X - 14, sy, formatPdfINR(order.subtotal), {
    font: 'F1',
    size: 9.5,
    color: ESPRESSO,
    align: 'right',
  });
  sy -= 18;

  if (order.couponDiscount > 0) {
    page.addText(
      summaryX + 14,
      sy,
      order.couponCode ? `Discount (${order.couponCode})` : 'Promo Discount',
      {
        font: 'F1',
        size: 9.5,
        color: FOREST,
      }
    );
    page.addText(RIGHT_X - 14, sy, `- ${formatPdfINR(order.couponDiscount)}`, {
      font: 'F2',
      size: 9.5,
      color: FOREST,
      align: 'right',
    });
    sy -= 18;
  }

  page.addText(summaryX + 14, sy, 'Shipping', {
    font: 'F1',
    size: 9.5,
    color: MUTED,
  });
  page.addText(
    RIGHT_X - 14,
    sy,
    order.shippingFee === 0 ? 'FREE' : formatPdfINR(order.shippingFee),
    {
      font: 'F1',
      size: 9.5,
      color: order.shippingFee === 0 ? FOREST : ESPRESSO,
      align: 'right',
    }
  );

  sy -= 12;
  page.addLine(summaryX + 12, sy, RIGHT_X - 12, sy, BORDER, 0.8);
  sy -= 20;

  page.addText(
    summaryX + 14,
    sy,
    order.paymentMethod === 'COD' ? 'Payable on Delivery' : 'Total Paid',
    {
      font: 'F2',
      size: 11,
      color: ESPRESSO,
    }
  );
  page.addText(RIGHT_X - 14, sy, formatPdfINR(order.total), {
    font: 'F2',
    size: 12,
    color: TERRACOTTA,
    align: 'right',
  });

  // Draw clean footer on all pages
  pages.forEach((p, idx) => {
    p.addLine(MARGIN, 52, RIGHT_X, 52, BORDER, 0.6);
    p.addText(
      MARGIN,
      36,
      'kcross india store - Thank you for shopping authentic beauty & salon care.',
      {
        font: 'F1',
        size: 8.5,
        color: MUTED,
      }
    );
    p.addText(RIGHT_X, 36, `Page ${idx + 1} of ${pages.length}`, {
      font: 'F1',
      size: 8.5,
      color: MUTED,
      align: 'right',
    });
  });

  // Assemble valid PDF 1.4 structure with byte-accurate xref table
  // Object 1: Catalog
  // Object 2: Pages
  // Object 3: Font Helvetica (/F1)
  // Object 4: Font Helvetica-Bold (/F2)
  // For each page i: Page obj (5 + i*2), Content stream obj (6 + i*2)
  const objects: Array<{ id: number; body: string }> = [];
  const pageObjIds = pages.map((_, idx) => 5 + idx * 2);

  objects.push({
    id: 1,
    body: '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
  });
  objects.push({
    id: 2,
    body: `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`,
  });
  objects.push({
    id: 3,
    body: '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  });
  objects.push({
    id: 4,
    body: '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  });

  pages.forEach((p, idx) => {
    const pageId = 5 + idx * 2;
    const contentId = pageId + 1;
    const stream = p.cmds.join('\n') + '\n';
    objects.push({
      id: pageId,
      body: `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
    });
    objects.push({
      id: contentId,
      body: `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
    });
  });

  const encoder = new TextEncoder();
  const headerBytes = new Uint8Array([
    ...encoder.encode('%PDF-1.4\n'),
    0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
  ]);

  const chunks: Uint8Array[] = [headerBytes];
  const offsets: number[] = [0]; // obj 0 free entry
  let currentOffset = headerBytes.length;

  for (const obj of objects) {
    offsets.push(currentOffset);
    const bytes = encoder.encode(obj.body);
    chunks.push(bytes);
    currentOffset += bytes.length;
  }

  const xrefOffset = currentOffset;
  const totalObjs = objects.length + 1;
  let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const tailBytes = encoder.encode(xref + trailer);
  chunks.push(tailBytes);

  const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
  const pdfBytes = new Uint8Array(totalLength);
  let cursor = 0;
  for (const chunk of chunks) {
    pdfBytes.set(chunk, cursor);
    cursor += chunk.length;
  }
  return pdfBytes;
}

export function triggerOrderPdfDownload(
  order: OrderRecord,
  catalog: Product[] = []
): string {
  const bytes = buildOrderPdfBytes(order, catalog);
  const blobBuffer = new Uint8Array(bytes.byteLength);
  blobBuffer.set(bytes);
  const blob = new Blob([blobBuffer], { type: 'application/pdf' });
  const filename = getOrderPdfFilename(order.orderNumber);
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 4000);

  return filename;
}
