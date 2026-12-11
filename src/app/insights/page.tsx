"use client";

import { useState, type FormEvent } from "react";
import { ArrowDownToLine, Mail, Send } from "lucide-react";
import InsightsDashboard from "./insights-dashboard";
import { useAuthSession } from "../../lib/auth";

type ReportFormat = "pdf" | "png";
type ReportNotice = {
  kind: "success" | "error";
  message: string;
};

interface GeneratedReport {
  blob: Blob;
  fileName: string;
}

function createFileName(format: ReportFormat): string {
  const date = new Date().toISOString().slice(0, 10);
  return `stillwater-wellness-report-${date}.${format}`;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("The report image could not be created."));
      }
    }, "image/png");
  });
}

function downloadBlob(blob: Blob, fileName: string) {
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("The report file could not be prepared for email."));
        return;
      }
      const base64 = reader.result.split(",")[1];
      if (!base64) {
        reject(new Error("The report file could not be prepared for email."));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () =>
      reject(new Error("The report file could not be prepared for email."));
    reader.readAsDataURL(blob);
  });
}

async function createReport(format: ReportFormat): Promise<GeneratedReport> {
  const captureArea = document.getElementById("report-capture-area");
  if (!captureArea) {
    throw new Error("The report preview is not available. Please reload Insights.");
  }

  await document.fonts.ready;
  const html2canvas = (await import("html2canvas")).default;
  const canvas = await html2canvas(captureArea, {
    backgroundColor: "#FFFFFF",
    logging: false,
    scale: Math.min(Math.max(window.devicePixelRatio || 2, 2), 3),
    useCORS: true,
  });
  const fileName = createFileName(format);

  if (format === "png") {
    return { blob: await canvasToBlob(canvas), fileName };
  }

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  pdf.setProperties({
    title: "Stillwater Wellness Report",
    subject: "Personal reflection insights",
    creator: "Stillwater",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const contentTop = 30;
  const contentHeight = pageHeight - contentTop - 14;
  const millimetersPerPixel = contentWidth / canvas.width;
  const pixelsPerPage = contentHeight / millimetersPerPixel;
  const pageCount = Math.max(1, Math.ceil(canvas.height / pixelsPerPage));
  const timestamp = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date());

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    if (pageIndex > 0) {
      pdf.addPage("a4", "portrait");
    }

    pdf.setFillColor(59, 82, 102);
    pdf.rect(0, 0, pageWidth, 22, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(255, 255, 255);
    pdf.text("Stillwater Wellness Report", margin, 10);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.text(timestamp, pageWidth - margin, 10, { align: "right" });

    const sourceY = Math.floor(pageIndex * pixelsPerPage);
    const sourceHeight = Math.min(
      Math.ceil(pixelsPerPage),
      canvas.height - sourceY,
    );
    const pageCanvas = document.createElement("canvas");
    pageCanvas.width = canvas.width;
    pageCanvas.height = sourceHeight;
    const context = pageCanvas.getContext("2d");
    if (!context) {
      throw new Error("The PDF page could not be rendered.");
    }
    context.drawImage(
      canvas,
      0,
      sourceY,
      canvas.width,
      sourceHeight,
      0,
      0,
      canvas.width,
      sourceHeight,
    );
    pdf.addImage(
      pageCanvas.toDataURL("image/png"),
      "PNG",
      margin,
      contentTop,
      contentWidth,
      sourceHeight * millimetersPerPixel,
      undefined,
      "FAST",
    );
    pdf.setTextColor(116, 128, 141);
    pdf.setFontSize(7);
    pdf.text(
      `Page ${pageIndex + 1} of ${pageCount}`,
      pageWidth - margin,
      pageHeight - 7,
      { align: "right" },
    );
  }

  return { blob: pdf.output("blob"), fileName };
}

function ShareReportCard() {
  const { user } = useAuthSession();
  const [format, setFormat] = useState<ReportFormat>("pdf");
  const [email, setEmail] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"download" | "email" | null>(
    null,
  );
  const [notice, setNotice] = useState<ReportNotice | null>(null);

  async function handleDownload() {
    setBusyAction("download");
    setNotice(null);
    try {
      const report = await createReport(format);
      downloadBlob(report.blob, report.fileName);
      setNotice({
        kind: "success",
        message: "Your report was downloaded.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "The report could not be generated. Please try again.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyAction("email");
    setNotice(null);
    const recipientEmail = (email ?? user?.email ?? "").trim();
    try {
      const report = await createReport(format);
      const fileBase64 = await blobToBase64(report.blob);
      const response = await fetch("/api/send-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: recipientEmail,
          format,
          fileBase64,
          fileName: report.fileName,
        }),
      });
      const result: unknown = await response.json();
      if (
        !response.ok ||
        typeof result !== "object" ||
        result === null ||
        !("ok" in result) ||
        result.ok !== true
      ) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "The report could not be sent. Please try again.";
        throw new Error(message);
      }

      if ("mode" in result && result.mode === "demo") {
        downloadBlob(report.blob, report.fileName);
        setNotice({
          kind: "success",
          message:
            "Report generated & sent! Demo mode did not send email; a copy was downloaded instead.",
        });
      } else {
        setNotice({
          kind: "success",
          message: `Your report was sent to ${recipientEmail}.`,
        });
      }
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "The report could not be sent. Please try again.",
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <section className="share-report-card" aria-labelledby="share-report-title">
      <div className="share-report-heading">
        <span className="share-report-icon" aria-hidden="true">
          <Mail size={18} strokeWidth={1.7} />
        </span>
        <div>
          <p className="card-kicker">KEEP A COPY OR SHARE</p>
          <h2 id="share-report-title">Share &amp; Email Report</h2>
          <p>Create a calm PDF or high-resolution PNG of these insights.</p>
        </div>
      </div>
      <form className="share-report-form" onSubmit={handleSend}>
        <label className="share-report-field">
          <span>Report format</span>
          <select
            onChange={(event) => setFormat(event.target.value as ReportFormat)}
            value={format}
          >
            <option value="pdf">PDF Document</option>
            <option value="png">PNG Image</option>
          </select>
        </label>
        <label className="share-report-field">
          <span>Recipient email</span>
          <input
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
            type="email"
            value={email ?? user?.email ?? ""}
          />
        </label>
        <div className="share-report-actions">
          <button
            className="share-report-download"
            disabled={busyAction !== null}
            onClick={handleDownload}
            type="button"
          >
            <ArrowDownToLine size={15} aria-hidden="true" />
            {busyAction === "download" ? "Creating file…" : "Download File"}
          </button>
          <button
            className="share-report-send"
            disabled={busyAction !== null}
            type="submit"
          >
            <Send size={15} aria-hidden="true" />
            {busyAction === "email" ? "Preparing email…" : "Send to Email"}
          </button>
        </div>
      </form>
      {notice && (
        <p
          className={`share-report-notice share-report-notice-${notice.kind}`}
          role={notice.kind === "error" ? "alert" : "status"}
        >
          {notice.message}
        </p>
      )}
    </section>
  );
}

export default function InsightsPage() {
  return <InsightsDashboard reportTools={<ShareReportCard />} />;
}
