// The small part of pdfkit (0.21, MIT; step 0.8.4.2) that the PDF report uses. pdfkit ships no types of its
// own and no extra package is added for them (the founder approved pdfkit alone), so the calls used are
// declared here. Only lib/pdf/writer.ts and components/pdf-maker.ts use them.
declare module "pdfkit" {
  interface TextOptions {
    lineBreak?: boolean;
    baseline?: "alphabetic" | "top" | "middle" | "bottom" | number;
    features?: string[];
    characterSpacing?: number;
  }
  interface PDFKitInfo {
    Title?: string;
    Author?: string;
    Subject?: string;
    Creator?: string;
    Producer?: string;
  }
  interface DocumentOptions {
    /** The default font; null = none. */
    font?: string | null;
    autoFirstPage?: boolean;
    size?: string | [number, number];
    margin?: number;
    lang?: string;
    displayTitle?: boolean;
    pdfVersion?: string;
    compress?: boolean;
    info?: PDFKitInfo;
  }
  interface EmbeddedFont {
    font: { hasGlyphForCodePoint(cp: number): boolean };
  }
  class PDFDocument {
    constructor(options?: DocumentOptions);
    info: PDFKitInfo;
    _font: EmbeddedFont;
    on(event: "data", fn: (chunk: Uint8Array) => void): this;
    on(event: "end", fn: () => void): this;
    on(event: "error", fn: (err: unknown) => void): this;
    registerFont(name: string, src: Uint8Array | ArrayBuffer): this;
    font(name: string): this;
    fontSize(size: number): this;
    widthOfString(text: string, options?: TextOptions): number;
    addPage(options?: { size?: string | [number, number]; margin?: number }): this;
    text(text: string, x: number, y: number, options?: TextOptions): this;
    fillColor(colour: string, opacity?: number): this;
    strokeColor(colour: string, opacity?: number): this;
    fillOpacity(opacity: number): this;
    strokeOpacity(opacity: number): this;
    opacity(opacity: number): this;
    lineWidth(w: number): this;
    lineCap(cap: "butt" | "round" | "square"): this;
    save(): this;
    restore(): this;
    translate(x: number, y: number): this;
    scale(k: number): this;
    rotate(angle: number, options?: { origin?: [number, number] }): this;
    rect(x: number, y: number, w: number, h: number): this;
    roundedRect(x: number, y: number, w: number, h: number, r: number): this;
    moveTo(x: number, y: number): this;
    lineTo(x: number, y: number): this;
    path(d: string): this;
    fill(colour?: string): this;
    stroke(colour?: string): this;
    clip(): this;
    end(): void;
  }
  export default PDFDocument;
}
