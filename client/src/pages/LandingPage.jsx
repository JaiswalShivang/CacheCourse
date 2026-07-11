import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import styles from './LandingPage.module.css'

/* ── SVG Schematic Tree (hero diagram) ────────────────────────────────────────
   Built in SVG, using the Drafting Table palette.
   Chapter → Subtopic → Leaf tree with status nodes and connector lines.
   ─────────────────────────────────────────────────────────────────────────── */

function SchematicTree() {
  // Node positions (hand-tuned for a clean schematic look)
  // Root chapter node at top-center
  // Two subtopic nodes below
  // Three leaf nodes at bottom, with different cache states

  return (
    <svg
      className={styles.heroSvg}
      viewBox="0 0 520 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="CacheCourse structural tree diagram"
    >
      {/* Grid reference lines — faint drafting-table reference */}
      <defs>
        <pattern id="micro-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#C9D2C2" strokeWidth="0.5" opacity="0.4"/>
        </pattern>
        <marker id="arrow-signal" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0,0 L0,6 L6,3 z" fill="#2C5CE0"/>
        </marker>
        <marker id="arrow-ink" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0,0 L0,6 L6,3 z" fill="#1E2B22"/>
        </marker>
      </defs>
      <rect width="520" height="360" fill="url(#micro-grid)"/>

      {/* ── Connector lines ─────────────────────────────────────────────── */}
      {/* Chapter → Subtopic 1 */}
      <line x1="260" y1="82" x2="155" y2="158" stroke="#1E2B22" strokeWidth="1" strokeDasharray="4 3"/>
      {/* Chapter → Subtopic 2 */}
      <line x1="260" y1="82" x2="370" y2="158" stroke="#1E2B22" strokeWidth="1" strokeDasharray="4 3"/>
      {/* Subtopic 1 → Leaf 1 */}
      <line x1="155" y1="198" x2="90" y2="270" stroke="#1E2B22" strokeWidth="1" strokeDasharray="4 3"/>
      {/* Subtopic 1 → Leaf 2 */}
      <line x1="155" y1="198" x2="215" y2="270" stroke="#1E2B22" strokeWidth="1" strokeDasharray="4 3"/>
      {/* Subtopic 2 → Leaf 3 */}
      <line x1="370" y1="198" x2="390" y2="270" stroke="#1E2B22" strokeWidth="1" strokeDasharray="4 3"/>

      {/* ── Level labels (schematic annotation style) ─────────────────── */}
      <text x="14" y="68" fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="#4B5A4F" letterSpacing="1">L1</text>
      <line x1="28" y1="66" x2="28" y2="100" stroke="#C9D2C2" strokeWidth="1"/>
      <text x="14" y="178" fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="#4B5A4F" letterSpacing="1">L2</text>
      <line x1="28" y1="176" x2="28" y2="210" stroke="#C9D2C2" strokeWidth="1"/>
      <text x="14" y="284" fontFamily="IBM Plex Mono, monospace" fontSize="9" fill="#4B5A4F" letterSpacing="1">L3</text>
      <line x1="28" y1="282" x2="28" y2="316" stroke="#C9D2C2" strokeWidth="1"/>

      {/* Horizontal guide lines */}
      <line x1="36" y1="66" x2="480" y2="66" stroke="#C9D2C2" strokeWidth="0.5" strokeDasharray="3 6"/>
      <line x1="36" y1="176" x2="480" y2="176" stroke="#C9D2C2" strokeWidth="0.5" strokeDasharray="3 6"/>
      <line x1="36" y1="282" x2="480" y2="282" stroke="#C9D2C2" strokeWidth="0.5" strokeDasharray="3 6"/>

      {/* ── Chapter node (L1) — cache HIT ─────────────────────────────── */}
      <rect x="180" y="38" width="160" height="44" fill="#EAEDE6" stroke="#1D7A52" strokeWidth="1.5"/>
      {/* Corner ticks */}
      <path d="M178,36 L178,41 M178,36 L183,36" stroke="#1E2B22" strokeWidth="1.5"/>
      <path d="M342,36 L342,41 M342,36 L337,36" stroke="#1E2B22" strokeWidth="1.5"/>
      <path d="M178,84 L178,79 M178,84 L183,84" stroke="#1E2B22" strokeWidth="1.5"/>
      <path d="M342,84 L342,79 M342,84 L337,84" stroke="#1E2B22" strokeWidth="1.5"/>
      <text x="260" y="55" textAnchor="middle" fontFamily="IBM Plex Sans Condensed, sans-serif" fontSize="11" fontWeight="700" fill="#1E2B22">Chapter 4</text>
      <text x="260" y="68" textAnchor="middle" fontFamily="IBM Plex Sans Condensed, sans-serif" fontSize="9.5" fill="#4B5A4F">Memory Systems</text>
      {/* HIT stamp */}
      <rect x="226" y="74" width="28" height="11" fill="#1D7A52" opacity="0.12" stroke="#1D7A52" strokeWidth="0.8"/>
      <text x="240" y="82" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7" fill="#1D7A52" letterSpacing="1">HIT</text>

      {/* ── Subtopic nodes (L2) ────────────────────────────────────────── */}
      {/* Subtopic 1 — HIT */}
      <rect x="80" y="158" width="150" height="40" fill="#EAEDE6" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M78,156 L78,161 M78,156 L83,156" stroke="#1E2B22" strokeWidth="1.2"/>
      <path d="M232,156 L232,161 M232,156 L227,156" stroke="#1E2B22" strokeWidth="1.2"/>
      <path d="M78,200 L78,195 M78,200 L83,200" stroke="#1E2B22" strokeWidth="1.2"/>
      <path d="M232,200 L232,195 M232,200 L227,200" stroke="#1E2B22" strokeWidth="1.2"/>
      <text x="155" y="172" textAnchor="middle" fontFamily="IBM Plex Sans Condensed, sans-serif" fontSize="10.5" fontWeight="700" fill="#1E2B22">Cache Coherence</text>
      <text x="155" y="184" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fill="#4B5A4F">pp. 91–103</text>
      <rect x="131" y="192" width="24" height="9" fill="#1D7A52" opacity="0.12" stroke="#1D7A52" strokeWidth="0.7"/>
      <text x="143" y="199" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fill="#1D7A52" letterSpacing="0.8">HIT</text>

      {/* Subtopic 2 — WARMING */}
      <rect x="295" y="158" width="150" height="40" fill="#EAEDE6" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M293,156 L293,161 M293,156 L298,156" stroke="#1E2B22" strokeWidth="1.2"/>
      <path d="M447,156 L447,161 M447,156 L442,156" stroke="#1E2B22" strokeWidth="1.2"/>
      <path d="M293,200 L293,195 M293,200 L298,200" stroke="#1E2B22" strokeWidth="1.2"/>
      <path d="M447,200 L447,195 M447,200 L442,200" stroke="#1E2B22" strokeWidth="1.2"/>
      <text x="370" y="172" textAnchor="middle" fontFamily="IBM Plex Sans Condensed, sans-serif" fontSize="10.5" fontWeight="700" fill="#1E2B22">Write Policies</text>
      <text x="370" y="184" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8" fill="#4B5A4F">pp. 104–115</text>
      <rect x="338" y="192" width="40" height="9" fill="#B98A00" opacity="0.12" stroke="#B98A00" strokeWidth="0.7"/>
      <text x="358" y="199" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fill="#B98A00" fontStyle="italic" letterSpacing="0.8">WARMING</text>

      {/* ── Leaf nodes (L3) ────────────────────────────────────────────── */}
      {/* Leaf 1 — HIT */}
      <rect x="38" y="270" width="104" height="36" fill="#EAEDE6" stroke="#1D7A52" strokeWidth="1.2"/>
      <path d="M36,268 L36,273 M36,268 L41,268" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M144,268 L144,273 M144,268 L139,268" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M36,308 L36,303 M36,308 L41,308" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M144,308 L144,303 M144,308 L139,308" stroke="#1E2B22" strokeWidth="1"/>
      <text x="90" y="283" textAnchor="middle" fontFamily="IBM Plex Sans Condensed, sans-serif" fontSize="9.5" fontWeight="700" fill="#1E2B22">MESI Protocol</text>
      <text x="90" y="294" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#4B5A4F">pp. 91–96</text>
      <rect x="68" y="300" width="24" height="9" fill="#1D7A52" opacity="0.12" stroke="#1D7A52" strokeWidth="0.7"/>
      <text x="80" y="307" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6" fill="#1D7A52" letterSpacing="0.8">HIT</text>

      {/* Leaf 2 — WARMING */}
      <rect x="162" y="270" width="107" height="36" fill="#EAEDE6" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M160,268 L160,273 M160,268 L165,268" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M271,268 L271,273 M271,268 L266,268" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M160,308 L160,303 M160,308 L165,308" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M271,308 L271,303 M271,308 L266,308" stroke="#1E2B22" strokeWidth="1"/>
      <text x="215" y="283" textAnchor="middle" fontFamily="IBM Plex Sans Condensed, sans-serif" fontSize="9.5" fontWeight="700" fill="#1E2B22">Write-back</text>
      <text x="215" y="294" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#4B5A4F">pp. 104–109</text>
      <rect x="183" y="300" width="40" height="9" fill="#B98A00" opacity="0.12" stroke="#B98A00" strokeWidth="0.7"/>
      <text x="203" y="307" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6" fill="#B98A00" fontStyle="italic" letterSpacing="0.8">WARMING</text>

      {/* Leaf 3 — COLD */}
      <rect x="338" y="270" width="104" height="36" fill="#EAEDE6" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M336,268 L336,273 M336,268 L341,268" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M444,268 L444,273 M444,268 L439,268" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M336,308 L336,303 M336,308 L341,308" stroke="#1E2B22" strokeWidth="1"/>
      <path d="M444,308 L444,303 M444,308 L439,308" stroke="#1E2B22" strokeWidth="1"/>
      <text x="390" y="283" textAnchor="middle" fontFamily="IBM Plex Sans Condensed, sans-serif" fontSize="9.5" fontWeight="700" fill="#1E2B22">False Sharing</text>
      <text x="390" y="294" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7.5" fill="#4B5A4F">pp. 110–115</text>
      <rect x="366" y="300" width="28" height="9" fill="transparent" stroke="#4B5A4F" strokeWidth="0.7"/>
      <text x="380" y="307" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="6" fill="#4B5A4F" letterSpacing="0.8">COLD</text>

      {/* Signal trace line — animates from Leaf 1 to HIT stamp */}
      <line
        x1="90" y1="270"
        x2="240" y2="82"
        stroke="#2C5CE0"
        strokeWidth="1.5"
        strokeDasharray="600"
        strokeDashoffset="600"
        opacity="0"
      >
        <animate
          attributeName="stroke-dashoffset"
          from="600" to="0"
          dur="1.2s" begin="1s"
          fill="freeze"
          calcMode="spline"
          keySplines="0.4 0 0.2 1"
        />
        <animate
          attributeName="opacity"
          values="0;0.8;0"
          dur="1.8s" begin="1s"
          fill="freeze"
        />
      </line>
    </svg>
  )
}

/* ── Main component ────────────────────────────────────────────────────────── */

export default function LandingPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const handleGetStarted = () => navigate(user ? '/dashboard' : '/register')
  const handleSignIn = () => navigate(user ? '/dashboard' : '/login')

  return (
    <div className={styles.root}>
      {/* ── Nav ──────────────────────────────────────────────────────────── */}
      <nav className={styles.nav}>
        <Link to="/" className={styles.navBrand}>
          <span className={styles.navBrandGlyph}>CC</span>
          CacheCourse
        </Link>
        <div className={styles.navLinks}>
          {user ? (
            <button
              id="nav-dashboard-btn"
              className="btn btn-primary"
              onClick={() => navigate('/dashboard')}
              style={{ padding: '7px 18px', fontSize: '13px' }}
            >
              Open dashboard →
            </button>
          ) : (
            <>
              <button
                id="nav-login-btn"
                className="btn btn-ghost"
                onClick={handleSignIn}
                style={{ padding: '7px 16px', fontSize: '13px' }}
              >
                Sign in
              </button>
              <button
                id="nav-register-btn"
                className="btn btn-primary"
                onClick={handleGetStarted}
                style={{ padding: '7px 16px', fontSize: '13px' }}
              >
                Get started
              </button>
            </>
          )}
        </div>
      </nav>

      {/* ── Hero — SVG schematic diagram with headline label inside ──────── */}
      <section className={styles.hero} aria-label="Hero">
        <div className={styles.heroSchematic}>
          {/* Headline sits in the left field of the schematic */}
          <div className={styles.heroDiagramLabel}>
            <span className={styles.heroEyebrow}>vectorless structural retrieval</span>
            <h1 className={`${styles.heroHeadline} animate-fade-up`} style={{ animationDelay: '0.1s' }}>
              Study recall that{' '}
              <span className={styles.heroHeadlineAccent}>hits the cache.</span>
            </h1>
            <p
              className={`${styles.heroCopy} animate-fade-up`}
              style={{ animationDelay: '0.2s' }}
            >
              Upload your textbook PDF. Our system maps out your study guide — structure, chapters, and exact page ranges — and warms every exam-relevant topic into memory. 
              <strong>No guessing. No search delays. No hallucinated page numbers.</strong>
            </p>
            <div
              className={`${styles.heroCtas} animate-fade-up`}
              style={{ animationDelay: '0.3s' }}
            >
              <button
                id="hero-cta-primary"
                className="btn btn-primary"
                onClick={handleGetStarted}
                style={{ padding: '10px 22px' }}
              >
                {user ? 'Go to dashboard' : 'Start mapping'}
              </button>
              <button
                id="hero-cta-secondary"
                className="btn btn-ghost"
                onClick={() =>
                  document
                      .getElementById('how-it-works')
                      ?.scrollIntoView({ behavior: 'smooth' })
                }
                style={{ padding: '10px 22px' }}
              >
                How it works ↓
              </button>
            </div>
          </div>

          {/* SVG tree — right side of hero */}
          <div className={styles.heroSvgWrap} aria-hidden="true">
            <SchematicTree />
          </div>
        </div>
      </section>

      {/* ── Flow strip — Ingest → Index → Warm → Recall ──────────────────── */}
      <div id="how-it-works" className={styles.flowStrip}>
        <div className={styles.flowInner}>
          <div className={styles.flowNode}>
            <span className={styles.flowNodeStage}>stage 01</span>
            <div className={styles.flowNodeTitle}>Ingest</div>
            <p className={styles.flowNodeDesc}>
              Drop a PDF textbook. The server registers the file and opens your study dashboard immediately so you don't have to wait.
            </p>
            <span className={styles.flowArrow} aria-hidden="true">→</span>
          </div>
          <div className={styles.flowNode}>
            <span className={styles.flowNodeStage}>stage 02</span>
            <div className={styles.flowNodeTitle}>Map Layout</div>
            <p className={styles.flowNodeDesc}>
              An outline assistant builds a structural index of the book — listing all chapters, subtopics, and sections with exact page numbers.
            </p>
            <span className={styles.flowArrow} aria-hidden="true">→</span>
          </div>
          <div className={styles.flowNode}>
            <span className={styles.flowNodeStage}>stage 03</span>
            <div className={styles.flowNodeTitle}>Warm Cache</div>
            <p className={styles.flowNodeDesc}>
              The summarizer automatically analyzes exam-relevant sections. Mapped topics transition from <span className="stamp stamp-cold">COLD</span> to <span className="stamp stamp-warming">WARMING</span> and finally to <span className="stamp stamp-hit">HIT</span>.
            </p>
            <span className={styles.flowArrow} aria-hidden="true">→</span>
          </div>
          <div className={styles.flowNode}>
            <span className={styles.flowNodeStage}>stage 04</span>
            <div className={styles.flowNodeTitle}>Recall</div>
            <p className={styles.flowNodeDesc}>
              Click any mapped study topic to get instant concepts, key definitions, formulas, and high-yield exam practice questions.
            </p>
          </div>
        </div>
      </div>

      {/* ── Trust & Verification section ──────────────────────────────────── */}
      <section className={styles.mechSection} aria-label="Trust and verification">
        <div className={styles.mechInnerSingle}>
          <span className={styles.mechSectionEyebrow}>Trust &amp; Verification</span>
          <h2 className={styles.mechHeading}>
            Every study response is tied to the exact pages it came from — nothing is paraphrased from a guess.
          </h2>
          <p className={styles.mechBodySingle}>
            CacheCourse maps your textbook's outline coordinates once, verified directly against your PDF. When you query or study, you aren't getting general AI guesses. You are getting exact references to the pages you need to read.
          </p>
        </div>
      </section>

      {/* ── Feature callouts ─────────────────────────────────────────────── */}
      <section className={styles.featuresSection} aria-label="Key properties">
        <div className={styles.featureGrid}>
          <div className={styles.featureCard}>
            <span className={styles.featureGlyph}>✦</span>
            <h3 className={styles.featureTitle}>Verified Page Alignment</h3>
            <p className={styles.featureBody}>
              Every section links back to real pages in your PDF — never a guess. CacheCourse verifies that page coordinates are valid and fit your textbook exactly.
            </p>
          </div>
          <div className={styles.featureCard}>
            <span className={styles.featureGlyph}>⟳</span>
            <h3 className={styles.featureTitle}>Start Studying Instantly</h3>
            <p className={styles.featureBody}>
              Study sections the moment they are processed. You can read, review, and test yourself on finished chapters while other sections warm up in the background.
            </p>
          </div>
          <div className={styles.featureCard}>
            <span className={styles.featureGlyph}>⬡</span>
            <h3 className={styles.featureTitle}>Global Knowledge Sharing</h3>
            <p className={styles.featureBody}>
              If a textbook chapter has already been indexed and summarized by other students, you get instant access to those study guides immediately without waiting.
            </p>
          </div>
        </div>
      </section>

      {/* ── Collapsible Tech Specs Details ────────────────────────────────── */}
      <section className={styles.technicalSection}>
        <div className={styles.technicalInner}>
          <details className={styles.technicalDetails}>
            <summary className={styles.technicalSummary}>Technical Architecture Details (Developer Reference)</summary>
            <div className={styles.technicalContent}>
              <p>
                CacheCourse is built on a vectorless RAG architecture. Instead of chunking, embedding, and storing text in a vector database for similarity search, retrieval is driven by a structural index.
              </p>
              <ul>
                <li><strong>Indexing:</strong> A structural mapping agent reads the PDF document once to extract the outline hierarchy, matching each leaf node with <code>page_start</code> and <code>page_end</code> attributes.</li>
                <li><strong>Grounded Context:</strong> When generating or retrieving summaries, the system slices the exact page range from the document text to feed directly into the LLM context window.</li>
                <li><strong>Tech Stack:</strong> FastAPI backend, MongoDB Atlas cache store, LangGraph pipeline orchestrator with RetryPolicy, LiteLLM gateway, and Llama 3.3 / Gemini 2.5 flash models.</li>
              </ul>
            </div>
          </details>
        </div>
      </section>

      {/* ── Bottom CTA ────────────────────────────────────────────────────── */}
      <section className={styles.ctaSection} aria-label="Get started">
        <h2 className={styles.ctaHeading}>
          Your study cache is empty.
          <br />
          Time to warm it up.
        </h2>
        <p className={styles.ctaSub}>
          Upload any PDF textbook and CacheCourse will map its structure, warm every
          exam-relevant section, and give you instant, structured recall.
        </p>
        <div className={styles.ctaActions}>
          <button
            id="cta-bottom-primary"
            className="btn btn-primary"
            onClick={handleGetStarted}
            style={{ padding: '11px 28px', fontSize: '15px' }}
          >
            {user ? 'Open your cache' : 'Create account'}
          </button>
          {!user && (
            <button
              id="cta-bottom-signin"
              className="btn btn-ghost"
              onClick={handleSignIn}
              style={{ padding: '11px 24px', fontSize: '15px' }}
            >
              Sign in
            </button>
          )}
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────────────────────────── */}
      <footer className={styles.footer}>
        <Link to="/" className={styles.footerBrand}>
          CacheCourse
        </Link>
        <div className={styles.footerLinks}>
          <Link to="/register" className={styles.footerLink}>Get started</Link>
          <Link to="/login" className={styles.footerLink}>Sign in</Link>
        </div>
        <span className={styles.footerTagline}>vectorless structural retrieval</span>
      </footer>
    </div>
  )
}
