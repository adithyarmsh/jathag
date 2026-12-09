// Download file names (step 0.8.4.1, design spec §13.5, FR-DL-05): jathag_<name>_<ddmmyyyy>.png / .pdf.
import { describe, expect, it } from "vitest";
import { chartOwner, type ChartOwner } from "./chart-page";
import { downloadFileName, fileDatePart, fileNamePart } from "./download-name";

const named = (name: string): ChartOwner => ({ kind: "named", name });

describe("download file names", () => {
  it("lower case, every character that is not a letter, mark or digit removed", () => {
    expect(fileNamePart(named("Meera"))).toBe("meera");
    expect(fileNamePart(named("D'Souza"))).toBe("dsouza");
    expect(fileNamePart(named("Anna Maria Rao"))).toBe("annamariarao");
    expect(fileNamePart(named("Ravi K. (Bangalore), Jr.!"))).toBe("ravikbangalorejr");
    expect(fileNamePart(named("Meera 2"))).toBe("meera2");
    expect(fileNamePart(named("Baby #3 🌟"))).toBe("baby3");
    expect(fileNamePart(named("Zoë-Élise"))).toBe("zoëélise");
  });

  it("any script: Devanagari and Tamil keep their letters AND vowel signs (combining marks)", () => {
    expect(fileNamePart(named("अदिति शर्मा"))).toBe("अदितिशर्मा");
    // Tamil "மீனா" = ம + ீ (vowel sign, a mark) + ன + ா (vowel sign); the space and the dot go
    expect(fileNamePart(named("மீனா கு."))).toBe("மீனாகு");
    expect(fileNamePart(named("மீனா"))).toBe("மீனா");
    expect(fileNamePart(named("ಅಮೃತ"))).toBe("ಅಮೃತ"); // Kannada, with its vowel sign
  });

  it("empty name, the default 'My chart' and a name with nothing left → mychart; the sample → sample", () => {
    expect(fileNamePart(chartOwner({ kind: "profile", id: "p", edit: false }, "", "My chart"))).toBe("mychart");
    expect(fileNamePart(chartOwner({ kind: "profile", id: "p", edit: false }, "My chart", "My chart"))).toBe("mychart");
    expect(fileNamePart(named("🌟 ✨"))).toBe("mychart");
    expect(fileNamePart(named("!!!"))).toBe("mychart");
    expect(fileNamePart({ kind: "sample" })).toBe("sample");
  });

  it("the birth date as entered, day and month zero-padded", () => {
    expect(fileDatePart("1992-08-14")).toBe("14081992");
    expect(fileDatePart("2001-01-05")).toBe("05012001");
    expect(fileDatePart("1890-12-31")).toBe("31121890");
  });

  it("the whole name, .png now and .pdf for 0.8.4.2", () => {
    expect(downloadFileName(named("D'Souza"), "1992-08-14", "png")).toBe("jathag_dsouza_14081992.png");
    expect(downloadFileName({ kind: "sample" }, "1992-08-14", "png")).toBe("jathag_sample_14081992.png");
    expect(downloadFileName({ kind: "own" }, "2001-01-05", "pdf")).toBe("jathag_mychart_05012001.pdf");
    expect(downloadFileName(named("அதிதி"), "1985-03-09", "png")).toBe("jathag_அதிதி_09031985.png");
  });
});
