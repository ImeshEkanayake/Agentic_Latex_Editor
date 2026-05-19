import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PdfPreviewData } from "@shared/schemas/pdf";
import { PdfPreview } from "./PdfPreview";

const pdfPreview: PdfPreviewData = {
  rootPath: "/tmp/project",
  pdfPath: "/tmp/project/main.pdf",
  dataUrl: "data:application/pdf;base64,JVBERi0xLjQ=",
  byteLength: 128,
  loadedAt: new Date().toISOString()
};

describe("PdfPreview", () => {
  it("hides the browser PDF toolbar and sidebar by default", () => {
    render(<PdfPreview compileResult={null} isLoading={false} pdfError={null} pdfPreview={pdfPreview} />);

    const frame = screen.getByTitle("Compiled PDF preview");

    expect(frame).toHaveAttribute("src", expect.stringContaining("toolbar=0"));
    expect(frame).toHaveAttribute("src", expect.stringContaining("navpanes=0"));
    expect(screen.getByRole("button", { name: "Show PDF sidebar" })).toBeInTheDocument();
  });

  it("can switch to native PDF controls when needed", () => {
    render(<PdfPreview compileResult={null} isLoading={false} pdfError={null} pdfPreview={pdfPreview} />);

    fireEvent.click(screen.getByRole("button", { name: "Show PDF sidebar" }));

    const frame = screen.getByTitle("Compiled PDF preview");
    expect(frame).not.toHaveAttribute("src", expect.stringContaining("navpanes=0"));
    expect(screen.getByRole("button", { name: "Hide PDF sidebar" })).toBeInTheDocument();
  });

  it("updates the PDF zoom fragment from toolbar controls", () => {
    render(<PdfPreview compileResult={null} isLoading={false} pdfError={null} pdfPreview={pdfPreview} />);

    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));

    expect(screen.getByTitle("Compiled PDF preview")).toHaveAttribute("src", expect.stringContaining("zoom=125"));
  });
});
