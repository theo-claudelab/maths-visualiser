import qrcode from 'qrcode-generator';

// Accents and emoji, not just the Latin alphabet
qrcode.stringToBytes = (s: string) => [...new TextEncoder().encode(s)];
const QUIET = 4; // the blank edge scanners need

/** A QR code as an SVG path, or null if there's too much to fit. */
export function draw(text: string): { size: number; path: string } | null {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    let path = '';
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (!qr.isDark(y, x)) continue;
        let w = 1;
        while (x + w < n && qr.isDark(y, x + w)) w++;
        path += `M${x + QUIET} ${y + QUIET}h${w}v1h-${w}z`;
        x += w;
      }
    return { size: n + 2 * QUIET, path };
  } catch {
    return null; // too long
  }
}
