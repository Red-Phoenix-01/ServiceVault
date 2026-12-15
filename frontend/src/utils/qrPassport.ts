import QRCode from "qrcode";
import type { EquipmentPassportDetail } from "@/src/types";

const VALID_TOKEN_RE = /^SVP-[A-Z0-9]{12,60}$/;
const EMBEDDED_TOKEN_RE = /(?:servicevault:\/\/passport\/|\/passport\/)(SVP-[A-Za-z0-9_-]{12,60})(?:[/?#].*)?$/i;

export type QrMatrix = {
  size: number;
  modules: boolean[][];
};

export function normalizePassportQrInput(rawInput: string): string | null {
  if (!rawInput) return null;
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 256) return null;

  const match = trimmed.match(EMBEDDED_TOKEN_RE);
  const candidate = (match ? match[1] : trimmed).trim().toUpperCase();
  if (!VALID_TOKEN_RE.test(candidate)) {
    return null;
  }
  return candidate;
}

export function buildQrMatrix(value: string): QrMatrix {
  const qr = QRCode.create(value || "SVP-INVALID", {
    errorCorrectionLevel: "M",
  });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const modules: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(Boolean(data[r * size + c]));
    }
    modules.push(row);
  }
  return { size, modules };
}

export function buildQrSvgString(value: string, quietZone = 4): string {
  const { size, modules } = buildQrMatrix(value);
  const total = size + quietZone * 2;
  const rects: string[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        rects.push(`<rect x="${c + quietZone}" y="${r + quietZone}" width="1" height="1" fill="#0F172A"/>`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#FFFFFF"/>${rects.join("")}</svg>`;
}

function escapeHtml(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildPrintablePassportHtml(passport: EquipmentPassportDetail): string {
  const eq = passport.equipment;
  const qrSvg = buildQrSvgString(passport.qr_identity, 4);
  const modelText = eq.model ? escapeHtml(eq.model) : "Not specified";
  const serialText = eq.serial_number ? escapeHtml(eq.serial_number) : "Not specified";
  const locationText = eq.location ? escapeHtml(eq.location) : "Not specified";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>ServiceVault Equipment Passport - ${escapeHtml(eq.name)}</title>
  <style>
    @page { margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
    }
    .label-card {
      max-width: 460px;
      margin: 0 auto;
      border: 2px solid #0F172A;
      border-radius: 14px;
      padding: 20px;
      background: #FFFFFF;
    }
    .brand-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1.5px solid #E2E8F0;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .brand-title {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: 1.2px;
      color: #EA580C;
      text-transform: uppercase;
    }
    .brand-sub {
      font-size: 11px;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
    }
    .body-row {
      display: flex;
      gap: 18px;
      align-items: center;
    }
    .qr-box {
      width: 168px;
      height: 168px;
      padding: 6px;
      border: 1px solid #CBD5E1;
      border-radius: 10px;
      background: #FFFFFF;
      flex-shrink: 0;
    }
    .qr-box svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .details {
      flex: 1;
      min-width: 0;
    }
    .eq-name {
      font-size: 18px;
      font-weight: 800;
      margin: 0 0 4px 0;
      color: #0F172A;
      word-break: break-word;
    }
    .eq-cat {
      font-size: 12px;
      font-weight: 600;
      color: #475569;
      margin: 0 0 12px 0;
    }
    .meta-row {
      font-size: 12px;
      margin: 4px 0;
      color: #334155;
    }
    .meta-label {
      font-weight: 700;
      color: #0F172A;
    }
    .token-box {
      margin-top: 14px;
      padding: 8px 10px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #0F172A;
      word-break: break-all;
    }
    .scan-note {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px dashed #CBD5E1;
      font-size: 11px;
      color: #475569;
      line-height: 1.4;
    }
  </style>
</head>
<body>
  <div class="label-card">
    <div class="brand-bar">
      <span class="brand-title">ServiceVault</span>
      <span class="brand-sub">Equipment Passport</span>
    </div>
    <div class="body-row">
      <div class="qr-box">${qrSvg}</div>
      <div class="details">
        <h1 class="eq-name">${escapeHtml(eq.name)}</h1>
        <p class="eq-cat">${escapeHtml(eq.category_name)}</p>
        <div class="meta-row"><span class="meta-label">Model:</span> ${modelText}</div>
        <div class="meta-row"><span class="meta-label">Serial:</span> ${serialText}</div>
        <div class="meta-row"><span class="meta-label">Site:</span> ${locationText}</div>
      </div>
    </div>
    <div class="token-box">QR ID: ${escapeHtml(passport.qr_identity)}</div>
    <div class="scan-note">
      Authorized ServiceVault Staff: Scan this QR code in the Equipment Passport scanner to view asset specifications, service history, and field diagnostics.
    </div>
  </div>
</body>
</html>`;
}

export async function downloadPassportQrPngOnWeb(passport: EquipmentPassportDetail): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("Download is only supported in a web browser.");
  }

  const dataUrl = await QRCode.toDataURL(passport.qr_identity, {
    width: 640,
    margin: 4,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0F172A",
      light: "#FFFFFF",
    },
  });

  const slug = (passport.equipment.serial_number || passport.qr_identity)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `servicevault-passport-${slug}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function printPassportHtmlOnWeb(html: string): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return false;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1000);
    }
  }, 150);
  return true;
}
