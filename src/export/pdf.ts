// Minimal single-page PDF: one JPEG image filling a page of an exact physical size.
// With bleed, the page includes the bleed and /TrimBox marks where the paper is cut.

const PT_PER_MM = 72 / 25.4;

export interface PdfPage {
  jpeg: Uint8Array;
  widthPx: number;
  heightPx: number;
  /** Full page size including bleed, in mm. */
  pageWidthMm: number;
  pageHeightMm: number;
  bleedMm: number;
}

export function buildPdf(p: PdfPage): Uint8Array {
  const enc = new TextEncoder();
  const W = (p.pageWidthMm * PT_PER_MM).toFixed(3);
  const H = (p.pageHeightMm * PT_PER_MM).toFixed(3);
  const b = p.bleedMm * PT_PER_MM;
  const trim = [b, b, p.pageWidthMm * PT_PER_MM - b, p.pageHeightMm * PT_PER_MM - b].map((n) => n.toFixed(3)).join(' ');

  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (x: string | Uint8Array) => {
    const bytes = typeof x === 'string' ? enc.encode(x) : x;
    parts.push(bytes);
    length += bytes.length;
  };
  const obj = (n: number, body: () => void) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    body();
    push('\nendobj\n');
  };

  const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
  obj(3, () =>
    push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /BleedBox [0 0 ${W} ${H}] ` +
        `/TrimBox [${trim}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
    ),
  );
  obj(4, () => {
    push(
      `<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
    );
    push(p.jpeg);
    push('\nendstream');
  });
  obj(5, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));

  const xref = length;
  push(`xref\n0 6\n0000000000 65535 f \n`);
  for (let i = 1; i <= 5; i++) push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let o = 0;
  for (const part of parts) {
    out.set(part, o);
    o += part.length;
  }
  return out;
}
