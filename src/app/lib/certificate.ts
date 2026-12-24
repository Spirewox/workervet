import type { jsPDF as JsPDF } from "jspdf";
import displayFont from "../assets/fonts/funnel-display-800.ttf?url";
import textFont from "../assets/fonts/funnel-sans-400.ttf?url";
import strongFont from "../assets/fonts/funnel-sans-600.ttf?url";
import logo from "../../wv/logo/png/primary.png";
import symbol from "../../wv/graphics/symbol-blue.svg";
import { flatIconUrl, traitIcon } from "../components/brand/icons";
import { inWords, type TraitScore } from "./traits";

export interface CertificateData {
  name: string;
  /** The traits this certificate vouches for, each with its score. */
  traits: TraitScore[];
  /** The test or course they were earned in, such as "Patient care" or "Building trust". */
  source: string;
  kind: "test" | "course";
  certId: string;
  issued: Date;
}

/** The sentence under the name. The page and the PDF say the same words. */
export const certificateLine = ({ traits, source, kind }: Pick<CertificateData, "traits" | "source" | "kind">) => {
  if (kind === "course") return `completed the course ${source} and passed its check.`;
  const n = traits.length;
  if (n === 0) return `passed the ${source} test of workplace character.`;
  return n === 1
    ? `passed the test of ${traits[0].skill_name.toLowerCase()} at work, in the ${source} test.`
    : `passed ${n} traits of workplace character in the ${source} test: ${inWords(traits.map((t) => t.skill_name.toLowerCase()))}.`;
};

export const issuedOn = (date: Date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

// ---- Drawing ----------------------------------------------------------------
// The page is the brand's certificate template at A4: the logo on the margin,
// the name as the headline, the symbol bottom right, the record line at the
// foot. Type is real type in the brand's own fonts, so it prints sharp.

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const picture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("A picture on the certificate did not load. Try again."));
    img.src = src;
  });

const canvasOf = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w);
  canvas.height = Math.round(h);
  draw(canvas.getContext("2d")!);
  return canvas;
};

const asPng = async (src: string, w: number, h = w) => {
  const img = await picture(src);
  return canvasOf(w, h, (c) => c.drawImage(img, 0, 0, w, h)).toDataURL("image/png");
};

/** Bond paper: the brand's pale blue sheet, with its light and grain. */
const paper = () =>
  canvasOf(1754, 1240, (c) => {
    const sheet = c.createLinearGradient(700, 0, 1060, 1240);
    sheet.addColorStop(0, token("--wv-bond"));
    sheet.addColorStop(0.62, token("--wv-blue-wash"));
    sheet.addColorStop(1, token("--wv-carbon"));
    c.fillStyle = sheet;
    c.fillRect(0, 0, 1754, 1240);
    const pixels = c.getImageData(0, 0, 1754, 1240);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const speck = (Math.random() - 0.5) * 7;
      pixels.data[i] += speck; pixels.data[i + 1] += speck; pixels.data[i + 2] += speck;
    }
    c.putImageData(pixels, 0, 0);
  }).toDataURL("image/jpeg", 0.86);

const base64 = async (url: string) => {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

const FONTS = [["Display", displayFont], ["Text", textFont], ["Strong", strongFont]] as const;

/** Whether the brand font has every letter of a name. */
const canSet = (doc: JsPDF, text: string) => {
  const font = doc.getFont() as unknown as { metadata?: { characterToGlyph?: (code: number) => number } };
  const glyph = font.metadata?.characterToGlyph?.bind(font.metadata);
  return !glyph || [...text].every((ch) => ch === " " || glyph(ch.codePointAt(0)!) > 0);
};

export const buildCertificate = async (data: CertificateData): Promise<JsPDF> => {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4", compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 58;

  for (const [name, url] of FONTS) {
    doc.addFileToVFS(`${name}.ttf`, await base64(url));
    doc.addFont(`${name}.ttf`, name, "normal");
  }
  const type = (font: (typeof FONTS)[number][0], size: number, colour: string) => {
    doc.setFont(font, "normal");
    doc.setFontSize(size);
    doc.setTextColor(token(colour));
  };

  doc.setProperties({ title: `Workervet certificate ${data.certId}`, subject: "Certificate of workplace character", author: "Workervet" });
  doc.addImage(paper(), "JPEG", 0, 0, W, H);

  const mark = await picture(logo);
  doc.addImage(await asPng(logo, 1000, (1000 * mark.height) / mark.width), "PNG", M, 50, 202, (202 * mark.height) / mark.width);
  type("Strong", 10.5, "--wv-registry");
  const label = "WORKPLACE CHARACTER, ON RECORD";
  doc.text(label, W - M - doc.getTextWidth(label) - label.length * 1.47, 73, { charSpace: 1.47 });

  type("Text", 14.5, "--wv-registry");
  doc.text("This certifies that", M, 172);

  // The name takes the width it needs, and never leaves the margin.
  const width = W - 2 * M;
  type("Display", 80, "--wv-ink");
  const size = Math.min(80, (80 * width) / (doc.getTextWidth(data.name) * 0.98));
  if (canSet(doc, data.name)) {
    doc.setFontSize(size);
    doc.text(data.name, M, 178 + size * 0.86, { charSpace: -0.02 * size });
  } else {
    // A letter the font does not have: set the name with a font that has it, rather than lose the letter.
    const px = size * 4;
    const name = canvasOf(width * 4, px * 1.4, (c) => {
      c.font = `800 ${px}px "Funnel Display", system-ui, sans-serif`;
      const wide = c.measureText(data.name).width;
      if (wide > width * 4) c.font = `800 ${(px * width * 4) / wide}px "Funnel Display", system-ui, sans-serif`;
      c.fillStyle = token("--wv-ink");
      c.fillText(data.name, 0, px);
    });
    doc.addImage(name.toDataURL("image/png"), "PNG", M, 178 - size * 0.14, width, size * 1.4);
  }

  const under = 178 + size * 0.86;
  type("Text", 16.5, "--wv-ink");
  const lines = doc.splitTextToSize(certificateLine(data), 500) as string[];
  doc.text(lines, M, under + 40, { lineHeightFactor: 1.42 });

  // The traits, each with its own icon and score.
  const columns = 4;
  const rows = Math.ceil(data.traits.length / columns);
  const step = 58;
  const top = H - 104 - rows * step + 8;
  for (const [i, trait] of data.traits.entries()) {
    const x = M + (i % columns) * 146;
    const y = top + Math.floor(i / columns) * step;
    doc.addImage(await asPng(flatIconUrl(traitIcon(trait.skill_name)), 192), "PNG", x, y, 38, 38);
    type("Strong", 11, "--wv-registry");
    doc.text(trait.skill_name, x + 46, y + 13);
    type("Display", 20, "--wv-ink");
    doc.text(`${trait.percentage}%`, x + 46, y + 33);
  }
  doc.addImage(await asPng(symbol, 800), "PNG", W - M - 92, H - 92 - 130, 130, 130);

  // The record line
  const foot = H - 50;
  doc.setDrawColor(token("--wv-registry"));
  doc.setLineWidth(1);
  doc.line(M, foot - 20, W - M, foot - 20);
  type("Strong", 10.5, "--wv-registry");
  const count = `${data.traits.length} TRAIT${data.traits.length === 1 ? "" : "S"} PASSED`;
  doc.text([data.certId, data.source.toUpperCase(), ...(data.kind === "test" ? [count] : ["COURSE COMPLETED"])].join(" · "), M, foot, { charSpace: 1.47 });
  const date = `ISSUED ${issuedOn(data.issued).toUpperCase()}`;
  doc.text(date, W - M - doc.getTextWidth(date) - date.length * 1.47, foot, { charSpace: 1.47 });

  return doc;
};

export const generateCertificatePdf = async (data: CertificateData) => {
  const doc = await buildCertificate(data);
  doc.save(`workervet-certificate-${data.certId.toLowerCase()}.pdf`);
};
