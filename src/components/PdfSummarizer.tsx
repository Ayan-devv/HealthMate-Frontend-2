import { useRef, useState } from "react";
import { extractPdfText } from "../lib/pdf";
import { chunkByChars } from "../lib/chunk";

const MODEL = "gemini-2.5-flash"; // or "gemini-2.5-pro"

async function callGemini(prompt: string, temperature = 0.15): Promise<string> {
  const key = import.meta.env.VITE_GEMINI_KEY as string;
  if (!key) throw new Error("Missing VITE_GEMINI_KEY in .env");

  const endpoint =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=` +
    encodeURIComponent(key);

  const r = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      generationConfig: { temperature },
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });

  const json = await r.json();
  if (!r.ok) throw new Error(json?.error?.message || "Gemini error");

  const text =
    json?.candidates?.[0]?.content?.parts
      ?.map((p: any) => p?.text || "")
      .join("")
      .trim() || "";
  return text;
}

function mapPrompt(part: string, idx: number, total: number) {
  return `ROLE: Clinical summarizer. Extract concise, factual elements from this medical report text. No speculation.

Return exactly:
Patient/Context: (≤20 words)
Diagnoses: (comma-separated)
Key Findings: (≤40 words)
Labs/Imaging: (values + units only if present; ≤40 words)
Treatments/Medications: (names + dose/frequency if present; ≤30 words)
Recommendations (from report): (≤30 words)
Unknowns: (items explicitly not specified)

Chunk ${idx}/${total}:
${part}`;
}

function reducePrompt(partials: string[]) {
  return `You will merge structured chunk summaries of a medical report into a PROFESSIONAL, concise output.

STRICT FORMAT (no markdown headings; use these exact labels and limits):
=== Clinical Snapshot ===
[One short paragraph ≤90 words summarizing patient context, diagnoses, key findings. Professional tone.]

=== Patient Advice (English) ===
- 5–7 bullets, 6–14 words each
- Actionable items patient can do today
- Adherence to medications, follow-up timing, lifestyle guidance, red-flag symptoms
- Do NOT invent new facts

=== Patient Advice (Roman Urdu) ===
- 5–7 bullets mirroring English, easy Roman Urdu (e.g., "paani zyada piyay", "tez dard ho to foran doctor se rabta karein")

Global Limits:
- 220–260 words total
- No disclaimers beyond the advice itself
- Keep terminology simple but professional

Merge these chunk notes (deduplicate, prefer explicit/consistent items):
${partials.map((p, i) => `--- PART ${i + 1} ---\n${p}`).join("\n\n")}`;
}

function parseSections(text: string) {
  // We'll split based on the explicit section labels we enforced
  const snapshot = (text.split("=== Clinical Snapshot ===")[1] || "")
    .split("=== Patient Advice (English) ===")[0]
    ?.trim();
  const en = (text.split("=== Patient Advice (English) ===")[1] || "")
    .split("=== Patient Advice (Roman Urdu) ===")[0]
    ?.trim();
  const ur = (
    text.split("=== Patient Advice (Roman Urdu) ===")[1] || ""
  ).trim();

  return { snapshot: snapshot || "", english: en || "", romanUrdu: ur || "" };
}

function downloadTxt(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function PdfSummarizer() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [chars, setChars] = useState(0);
  const [chunksCount, setChunksCount] = useState(0);

  const [activeTab, setActiveTab] = useState<"snapshot" | "en" | "ur">(
    "snapshot"
  );
  const [snapshot, setSnapshot] = useState("");
  const [english, setEnglish] = useState("");
  const [romanUrdu, setRomanUrdu] = useState("");

  const [fileName, setFileName] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  async function summarizeText(text: string) {
    const chunks = chunkByChars(text, 8000);
    setChars(text.length);
    setChunksCount(chunks.length);

    const partials = await Promise.all(
      chunks.map((part, i) =>
        callGemini(mapPrompt(part, i + 1, chunks.length), 0.15)
      )
    );
    const final = await callGemini(reducePrompt(partials), 0.15);
    const sections = parseSections(final);

    setSnapshot(sections.snapshot);
    setEnglish(sections.english);
    setRomanUrdu(sections.romanUrdu);
    setActiveTab("snapshot");
  }

  async function handleFile(file: File) {
    setFileName(file.name);
    setBusy(true);
    setError("");
    setSnapshot("");
    setEnglish("");
    setRomanUrdu("");

    try {
      const text = await extractPdfText(file);
      if (!text)
        throw new Error(
          "No selectable text found. (Scanned PDF requires OCR.)"
        );
      await summarizeText(text);
    } catch (e: any) {
      setError(e?.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const combinedText = [
    "=== Clinical Snapshot ===",
    snapshot,
    "",
    "=== Patient Advice (English) ===",
    english,
    "",
    "=== Patient Advice (Roman Urdu) ===",
    romanUrdu,
  ].join("\n");

  return (
    <>
      {/* Dropzone */}
      <label
        className={`drop ${drag ? "drag" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files?.[0];
          if (f && f.type === "application/pdf") handleFile(f);
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        <div className="row" style={{ justifyContent: "center" }}>
          <div className="spinner" hidden={!busy}></div>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 4 }}>
              {fileName ? fileName : "Drop your PDF here or click to browse"}
            </div>
            <div className="muted" style={{ fontSize: 13 }}>
              100% local PDF parsing • Secure client-side summarization
            </div>
          </div>
        </div>
      </label>

      <div className="sep"></div>

      {/* Progress + stats */}
      <div className="row" aria-live="polite">
        <div className={`step ${busy ? "" : "ok"}`}>{busy ? "Analyzing…" : "Ready"}</div>
        <div className="step">•</div>
        <div className="step">Chars: {chars.toLocaleString()}</div>
        <div className="step">•</div>
        <div className="step">Chunks: {chunksCount}</div>
      </div>

      {/* Errors */}
      {error && (
        <div className="row" style={{ marginTop: 12, color: "var(--error)" }}>
          <strong>Error:</strong> <span>{error}</span>
        </div>
      )}

      {/* Tabs + output */}
      {(snapshot || english || romanUrdu) && (
        <>
          <div className="tabs">
            <button
              className={`tab ${activeTab === "snapshot" ? "active" : ""}`}
              onClick={() => setActiveTab("snapshot")}
            >
              Clinical Snapshot
            </button>
            <button
              className={`tab ${activeTab === "en" ? "active" : ""}`}
              onClick={() => setActiveTab("en")}
            >
              Patient Advice (EN)
            </button>
            <button
              className={`tab ${activeTab === "ur" ? "active" : ""}`}
              onClick={() => setActiveTab("ur")}
            >
              Patient Advice (Roman Urdu)
            </button>
          </div>

          <div className="output" style={{ minHeight: 160 }}>
            {activeTab === "snapshot" && (snapshot || "—")}
            {activeTab === "en" && (english || "—")}
            {activeTab === "ur" && (romanUrdu || "—")}
          </div>

          <div className="row" style={{ marginTop: 12 }}>
            <button
              className="btn copy"
              onClick={() =>
                navigator.clipboard.writeText(
                  activeTab === "snapshot"
                    ? snapshot
                    : activeTab === "en"
                      ? english
                      : romanUrdu
                )
              }
              disabled={!snapshot && !english && !romanUrdu}
            >
              Copy Current Tab
            </button>

            <button
              className="btn ghost"
              onClick={() => navigator.clipboard.writeText(combinedText)}
              disabled={!snapshot && !english && !romanUrdu}
            >
              Copy Full Summary
            </button>

            <button
              className="btn primary"
              onClick={() =>
                downloadTxt(
                  (fileName || "summary").replace(/\.pdf$/i, "") +
                    "_summary.txt",
                  combinedText
                )
              }
              disabled={!snapshot && !english && !romanUrdu}
            >
              Download .txt
            </button>
          </div>
        </>
      )}
    </>
  );
}
