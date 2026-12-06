import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import mammoth from "mammoth";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_PDF_PAGES = 40;
const MAX_TEXT_LENGTH = 150_000;

const skillAliases = [
  ["JavaScript", ["javascript", "js"]],
  ["TypeScript", ["typescript", "ts"]],
  ["React", ["react", "react.js", "reactjs"]],
  ["Next.js", ["next.js", "nextjs"]],
  ["HTML", ["html", "html5"]],
  ["CSS", ["css", "css3"]],
  ["Node.js", ["node.js", "nodejs"]],
  ["Python", ["python"]],
  ["Java", ["java"]],
  ["SQL", ["sql", "mysql", "postgresql", "postgres"]],
  ["REST APIs", ["rest api", "restful api", "rest apis"]],
  ["Docker", ["docker"]],
  ["Excel", ["excel", "microsoft excel"]],
  ["Tableau", ["tableau"]],
  ["Power BI", ["power bi"]],
  ["Statistics", ["statistics", "statistical analysis"]],
  ["Machine Learning", ["machine learning", "ml"]],
  ["TensorFlow", ["tensorflow"]],
  ["PyTorch", ["pytorch"]],
  ["NLP", ["natural language processing", "nlp"]],
  ["Figma", ["figma"]],
  ["UX Design", ["ux design", "user experience"]],
  ["UI Design", ["ui design", "user interface"]],
  ["User Research", ["user research", "usability research"]],
  ["Prototyping", ["prototyping", "prototypes"]],
  ["Adobe XD", ["adobe xd"]],
  ["Product Management", ["product management", "product manager"]],
  ["Agile", ["agile", "scrum"]],
  ["Roadmapping", ["roadmapping", "product roadmap"]],
  ["Analytics", ["analytics", "data analytics"]],
  ["Communication", ["communication", "stakeholder management"]],
  ["Git", ["git", "github"]],
  ["C++", ["c++"]],
  ["C#", ["c#"]],
  ["AWS", ["aws", "amazon web services"]],
  ["Azure", ["azure", "microsoft azure"]],
];

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function includesTerm(text, term) {
  const expression = escapeRegExp(term).replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^a-z0-9])${expression}(?=$|[^a-z0-9])`, "i").test(text);
}

function extractProfile(text) {
  const normalizedText = text.toLowerCase();
  const skills = skillAliases
    .filter(([, aliases]) => aliases.some((alias) => includesTerm(normalizedText, alias)))
    .map(([skill]) => skill);

  const experienceMatch = text.match(/\b(\d+(?:\.\d+)?\s*\+?\s*(?:years?|yrs?))\b/i);
  const educationMatch = text.match(
    /\b(Ph\.?\s?D\.?|doctorate|master'?s?|M\.?\s?S\.?|M\.?\s?Sc\.?|MBA|bachelor'?s?|B\.?\s?S\.?|B\.?\s?A\.?|B\.?\s?Tech|M\.?\s?Tech|associate'?s?|diploma)\b/i,
  );

  return {
    skills,
    experience: experienceMatch ? `${experienceMatch[1].replace(/\s+/g, " ")} of experience` : null,
    education: educationMatch ? educationMatch[1].replace(/\s+/g, " ") : null,
  };
}

async function extractPdfText(buffer) {
  const document = await pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    useSystemFonts: true,
  }).promise;

  if (document.numPages > MAX_PDF_PAGES) {
    await document.destroy();
    return { error: `Please upload a PDF with ${MAX_PDF_PAGES} pages or fewer.` };
  }

  const pages = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
  }
  await document.destroy();
  return { text: pages.join("\n") };
}

export async function POST(request) {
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
    console.error("Résumé parsing failed:", error);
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

  return Response.json(extractProfile(text));
}
