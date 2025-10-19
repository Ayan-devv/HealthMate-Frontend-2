import PdfSummarizer from "./components/PdfSummarizer";

export default function App() {
  return (
    <div className="container">
      <nav className="nav">
        <div className="brand">
          <div className="logo">MR</div>
          <div>
            <h1>HealthMate</h1>
            <div className="muted" style={{ fontSize: 12 }}>Fast. Private. Professional.</div>
          </div>
        </div>
      </nav>

      <section className="hero">
        <h2>Summarize medical PDFs in seconds</h2>
        <p className="muted">Client‑side parsing with AI‑powered output. Your documents never leave your device.</p>
      </section>

      <div className="grid">
        <section className="card">
          <h2 style={{ marginTop: 0, marginBottom: 6 }}>Upload Report</h2>
          <p className="muted" style={{ marginTop: 0 }}>Drop a PDF or click to browse. Parsing is local.</p>
          <PdfSummarizer />
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0, marginBottom: 6 }}>Why choose this tool</h2>
          <ul className="muted" style={{ marginTop: 0, lineHeight: 1.7 }}>
            <li>Concise, professional summaries for patients and clinicians</li>
            <li>Copy, download, and share with one click</li>
            <li>Responsive UI with subtle motion</li>
          </ul>
          <div className="sep"></div>
          <div className="kv">
            <div className="pill">Private</div>
            <div className="pill">Fast</div>
            <div className="pill">Accessible</div>
            <div className="pill">Bilingual Output</div>
          </div>
        </section>
      </div>
    </div>
  );
}
