import { FileCheck2, PanelLeftClose, PanelLeftOpen, ZoomIn, ZoomOut } from "lucide-react";
import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import type { CompileResult } from "@shared/schemas/compile";
import type { PdfPreviewData } from "@shared/schemas/pdf";

interface PdfPreviewProps {
  compileResult: CompileResult | null;
  isLoading: boolean;
  pdfError: string | null;
  pdfPreview: PdfPreviewData | null;
}

export function PdfPreview({
  compileResult,
  isLoading,
  pdfError,
  pdfPreview
}: PdfPreviewProps): ReactElement {
  const [showNativeControls, setShowNativeControls] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const statusText = getPdfStatusText({ compileResult, isLoading, pdfError, pdfPreview });
  const pdfSource = useMemo(() => {
    if (!pdfPreview) {
      return null;
    }

    const params = new URLSearchParams({
      view: "FitH",
      zoom: String(zoomPercent)
    });

    if (!showNativeControls) {
      params.set("toolbar", "0");
      params.set("navpanes", "0");
      params.set("scrollbar", "1");
    }

    return `${pdfPreview.dataUrl}#${params.toString()}`;
  }, [pdfPreview, showNativeControls, zoomPercent]);

  const decreaseZoom = (): void => {
    setZoomPercent((current) => Math.max(75, current - 25));
  };

  const increaseZoom = (): void => {
    setZoomPercent((current) => Math.min(200, current + 25));
  };

  return (
    <section className="pdf-preview" aria-label="PDF preview">
      <div className="panel-heading">
        <h2>PDF</h2>
        <div className="panel-actions">
          {pdfPreview ? (
            <button
              type="button"
              className="icon-button compact"
              aria-label={showNativeControls ? "Hide PDF sidebar" : "Show PDF sidebar"}
              title={showNativeControls ? "Hide PDF sidebar" : "Show PDF sidebar"}
              onClick={() => {
                setShowNativeControls((current) => !current);
              }}
            >
              {showNativeControls ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
            </button>
          ) : null}
          <button
            type="button"
            className="icon-button compact"
            aria-label="Zoom out"
            title="Zoom out"
            disabled={!pdfPreview || zoomPercent <= 75}
            onClick={decreaseZoom}
          >
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            className="icon-button compact"
            aria-label="Zoom in"
            title="Zoom in"
            disabled={!pdfPreview || zoomPercent >= 200}
            onClick={increaseZoom}
          >
            <ZoomIn size={15} />
          </button>
        </div>
      </div>

      <div className={pdfPreview ? "pdf-page pdf-page-live" : "pdf-page"}>
        <div className="paper-heading">
          <FileCheck2 size={24} />
          <div>
            <strong>Local-First AI-Assisted LaTeX Editor</strong>
            <span>{statusText}</span>
          </div>
        </div>
        {pdfError ? <div className="pdf-error">{pdfError}</div> : null}
        {pdfSource ? (
          <iframe
            className="pdf-frame"
            key={pdfSource}
            src={pdfSource}
            title="Compiled PDF preview"
          />
        ) : (
          <>
            {compileResult?.pdfPath ? <div className="pdf-path">{compileResult.pdfPath}</div> : null}
            <div className="paper-block wide" />
            <div className="paper-block" />
            <div className="paper-block short" />
            <div className="paper-columns">
              <div />
              <div />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function getPdfStatusText({
  compileResult,
  isLoading,
  pdfError,
  pdfPreview
}: PdfPreviewProps): string {
  if (isLoading) {
    return "Loading PDF preview";
  }

  if (pdfError) {
    return "PDF preview unavailable";
  }

  if (pdfPreview) {
    return "Compiled PDF ready";
  }

  if (compileResult?.status === "success") {
    return "Compiled PDF ready";
  }

  if (compileResult?.status === "failed") {
    return "Compile failed";
  }

  if (compileResult?.status === "tool_missing") {
    return "latexmk unavailable";
  }

  return "Draft preview";
}
