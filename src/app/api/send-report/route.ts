import { Resend } from "resend";

const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024;
const MAX_BASE64_LENGTH = Math.ceil((MAX_ATTACHMENT_BYTES * 4) / 3) + 4;
const MAX_REQUEST_LENGTH = MAX_BASE64_LENGTH + 1024 * 1024;

interface SendReportPayload {
  email: string;
  format: "pdf" | "png";
  fileBase64: string;
  fileName: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeFileName(fileName: string, format: "pdf" | "png"): string {
  const extension = `.${format}`;
  const safeName = fileName
    .replace(/[\u0000-\u001f\u007f/\\]/g, "_")
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .slice(0, 100);
  const baseName = safeName.replace(/\.[^.]+$/, "");
  return safeName.toLowerCase().endsWith(extension)
    ? safeName
    : `${baseName || "stillwater-wellness-report"}${extension}`;
}

function isSendReportPayload(value: unknown): value is SendReportPayload {
  return (
    isRecord(value) &&
    typeof value.email === "string" &&
    typeof value.format === "string" &&
    (value.format === "pdf" || value.format === "png") &&
    typeof value.fileBase64 === "string" &&
    typeof value.fileName === "string"
  );
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_LENGTH) {
    return Response.json({ error: "The report attachment is too large." }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "The request body must be valid JSON." }, { status: 400 });
  }

  if (!isSendReportPayload(payload)) {
    return Response.json({ error: "The report request is incomplete." }, { status: 400 });
  }

  const email = payload.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: "Enter a valid recipient email address." }, { status: 400 });
  }
  if (
    payload.fileBase64.length === 0 ||
    payload.fileBase64.length > MAX_BASE64_LENGTH ||
    payload.fileBase64.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(payload.fileBase64)
  ) {
    return Response.json({ error: "The report file is not valid base64 data." }, { status: 400 });
  }

  const fileBytes = Buffer.from(payload.fileBase64, "base64");
  if (
    fileBytes.byteLength === 0 ||
    fileBytes.byteLength > MAX_ATTACHMENT_BYTES ||
    fileBytes.toString("base64") !== payload.fileBase64
  ) {
    return Response.json({ error: "The report attachment is invalid or too large." }, { status: 400 });
  }

  const contentType = payload.format === "pdf" ? "application/pdf" : "image/png";
  const hasExpectedSignature =
    payload.format === "pdf"
      ? fileBytes.subarray(0, 5).toString("ascii") === "%PDF-"
      : fileBytes.subarray(0, 8).equals(
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        );
  if (!hasExpectedSignature) {
    return Response.json(
      { error: "The report format does not match the selected file type." },
      { status: 400 },
    );
  }

  const fileName = normalizeFileName(payload.fileName, payload.format);
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return Response.json({ ok: true, mode: "demo" });
  }

  try {
    const sender =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      "Stillwater Reports <onboarding@resend.dev>";
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: sender,
      to: email,
      subject: "Your Stillwater Wellness Report",
      html: "<p>Your Stillwater wellness report is attached. Take good care.</p>",
      attachments: [
        {
          filename: fileName,
          content: fileBytes,
          contentType,
        },
      ],
    });

    if (error) {
      console.error("Resend could not deliver a Stillwater report.", error);
      return Response.json(
        { error: "The report could not be emailed right now. Please try again." },
        { status: 502 },
      );
    }

    return Response.json({ ok: true, mode: "email" });
  } catch (error) {
    console.error("Stillwater report delivery failed.", error);
    return Response.json(
      { error: "The report could not be emailed right now. Please try again." },
      { status: 502 },
    );
  }
}
