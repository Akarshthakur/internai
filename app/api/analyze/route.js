import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import * as pdfjsWorker from "pdfjs-dist/legacy/build/pdf.worker.mjs";
import { rateLimited, tooManyRequests } from "../../../lib/rateLimit.js";
import { classifyFields } from "../../../ai/infer.js";
import { resolveProfile, ServiceError } from "../../../lib/analysis.js";

// Next bundles this route, so the worker's relative import never resolves.
// Hand PDF.js the handler directly and keep parsing on the main thread.
globalThis.pdfjsWorker = { WorkerMessageHandler: pdfjsWorker.WorkerMessageHandler };

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_PDF_PAGES = 40;
const MAX_TEXT_LENGTH = 150_000;

async function extractPdfText(buffer) {
  const task = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: true,
  });

  try {
    const document = await task.promise;
    if (document.numPages > MAX_PDF_PAGES) {
      return { error: `Please upload a PDF with ${MAX_PDF_PAGES} pages or fewer.` };
    }

    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
      page.cleanup();
    }
    return { text: pages.join("\n") };
  } finally {
    await task.destroy();
  }
}

export async function POST(request) {
  if (rateLimited(request)) return tooManyRequests();
  let formData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Please upload a PDF or DOCX résumé." }, { status: 400 });
  }

  const file = formData.get("resume");
  if (!(file instanceof File)) {
    return Response.json({ error: "Choose a résumé file to continue." }, { status: 400 });
  }
  if (file.size === 0) {
    return Response.json({ error: "This file is empty. Choose another résumé." }, { status: 400 });
  }
  if (file.size > MAX_FILE_SIZE) {
    return Response.json({ error: "Your résumé must be 5 MB or smaller." }, { status: 413 });
  }

  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension !== "pdf" && extension !== "docx") {
    return Response.json({ error: "Please choose a PDF or DOCX résumé." }, { status: 415 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let extracted;

  try {
    if (extension === "pdf") {
      if (buffer.subarray(0, 5).toString() !== "%PDF-") {
        return Response.json({ error: "This file doesn’t look like a valid PDF. Please check it and try again." }, { status: 400 });
      }
      extracted = await extractPdfText(buffer);
    } else {
      if (buffer.subarray(0, 2).toString() !== "PK") {
        return Response.json({ error: "This file doesn’t look like a valid DOCX. Please check it and try again." }, { status: 400 });
      }
      const result = await mammoth.extractRawText({ buffer });
      extracted = { text: result.value };
    }
  } catch (error) {
    console.error("Résumé parsing failed:", error?.message || error?.name || "Error");
    return Response.json(
      { error: "We couldn’t read this résumé. It may be damaged or password-protected." },
      { status: 422 },
    );
  }

  if (extracted.error) {
    return Response.json({ error: extracted.error }, { status: 422 });
  }

  const text = extracted.text.trim();
  if (text.length < 10) {
    return Response.json(
      { error: "We couldn’t find readable text. Please try a text-based PDF or DOCX file." },
      { status: 422 },
    );
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return Response.json({ error: "This résumé has too much text to analyze. Please upload a shorter file." }, { status: 413 });
  }

  try {
    const profile = await resolveProfile(text);
    let fields = [];
    try {
      fields = classifyFields(text);
    } catch (error) {
      console.error("Career field model failed:", error?.message || "Error");
    }
    return Response.json({ ...profile, fields });
  } catch (error) {
    const status = error instanceof ServiceError ? error.status : 502;
    const message = error instanceof ServiceError ? error.message : "The analysis service is unavailable.";
    console.error("Résumé analysis failed:", status);
    return Response.json({ error: message }, { status });
  }
}
