import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAttachmentFileType } from "../../src/utils/s3Utils.js";

describe("getAttachmentFileType", () => {
  it("uses a known extension, even over a wrong stored content type", () => {
    assert.equal(getAttachmentFileType("invoice.pdf", "application/octet-stream"), "pdf");
    assert.equal(getAttachmentFileType("rates.xlsx", "application/pdf"), "excel");
  });

  it("ignores the extension's case", () => {
    assert.equal(getAttachmentFileType("SCAN.JPG", null), "image");
    assert.equal(getAttachmentFileType("Waybill.Docx", null), "word");
  });

  it("falls back to the stored content type when the extension is unknown or missing", () => {
    assert.equal(getAttachmentFileType("invoice", "application/pdf"), "pdf");
    assert.equal(getAttachmentFileType("photo.heic", "image/heic"), "image");
    assert.equal(getAttachmentFileType(null, "Application/PDF; charset=binary"), "pdf");
    assert.equal(getAttachmentFileType("rates.csv", "text/csv"), "excel");
    assert.equal(getAttachmentFileType("notes.log", "text/plain"), "text");
  });

  it("recognises emails attached to an invoice", () => {
    assert.equal(getAttachmentFileType("original.msg", null), "email");
    assert.equal(getAttachmentFileType("original.eml", null), "email");
  });

  it("returns other when nothing identifies the file", () => {
    assert.equal(getAttachmentFileType("archive.zip", null), "other");
    assert.equal(getAttachmentFileType(null, null), "other");
    assert.equal(getAttachmentFileType("data.bin", "application/octet-stream"), "other");
  });
});
