export interface QrQuery {
  text: string;
}
export function readQr(input: string): QrQuery | null {
  const m = /^(?:make |create |generate )?(?:me )?(?:a )?qr(?: ?codes?)?(?: (?:generator|maker))?(?:(?: for| of| to| with)?(?::\s*| +)(.*))?$/i.exec(input.trimStart());
  return m && { text: m[1] ?? '' }; // a space at the end stays, so the next word can be typed after it
}
export const qrQuestion = (text: string) => (/^(?:for|of|to|with|generator|maker)\b|^[: ]/i.test(text) ? `qr code: ${text.trimStart()}` : text ? `qr code ${text}` : 'qr code');
/** What the code should hold: a web address needs its https:// or phones treat it as plain text. */
export const contents = (raw: string) => {
  const text = raw.trim();
  return /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#]\S*)?$/i.test(text) ? `https://${text}` : text;
};
