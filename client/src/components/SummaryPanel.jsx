import styles from './SummaryPanel.module.css'

/* ── MultiParagraph — splits on \n\n or \n and renders each as a <p> ───────── */
function MultiParagraph({ text, className }) {
  if (!text) return null
  // Split on double newline first, then handle single newlines within blocks
  const paras = text.split(/\n\n+/).flatMap((block) => {
    // If the block itself still has single newlines, keep them as a single paragraph
    return [block.trim()].filter(Boolean)
  })
  if (paras.length <= 1) {
    // Single paragraph — use pre-wrap for any remaining \n
    return <p className={className} style={{ whiteSpace: 'pre-wrap' }}>{text}</p>
  }
  return (
    <>
      {paras.map((para, i) => (
        <p key={i} className={className} style={{ whiteSpace: 'pre-wrap', marginBottom: i < paras.length - 1 ? '0.75em' : 0 }}>
          {para}
        </p>
      ))}
    </>
  )
}

function EmptyState({ status }) {
  if (status === 'warming') {
    return (
      <div className={styles.empty}>
        <div className={styles.warmingSpinner} />
        <h3 className={styles.emptyHeading}>Cache warming…</h3>
        <p className={styles.emptyBody}>
          Groq is generating this section's structured summary.
          Check back in a moment — the outline will stamp{' '}
          <span className="stamp stamp-hit">HIT</span> when it's ready.
        </p>
      </div>
    )
  }
  if (status === 'cold') {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyGlyph}>□</span>
        <h3 className={styles.emptyHeading}>Cache miss</h3>
        <p className={styles.emptyBody}>
          This section is queued for warming. Select a{' '}
          <span className="stamp stamp-hit">HIT</span> node in the outline to
          read its summary immediately.
        </p>
      </div>
    )
  }
  // Default — nothing selected
  return (
    <div className={styles.empty}>
      <span className={styles.emptyGlyph}>↤</span>
      <h3 className={styles.emptyHeading}>Select a section</h3>
      <p className={styles.emptyBody}>
        Navigate the memory map on the left. Leaf nodes marked{' '}
        <span className="stamp stamp-hit">HIT</span> have a complete summary
        ready to read.
      </p>
    </div>
  )
}

export default function SummaryPanel({ node }) {
  if (!node) {
    return (
      <div className={styles.panel}>
        <EmptyState status="default" />
      </div>
    )
  }

  if (!node.summary) {
    return (
      <div className={styles.panel}>
        <div className={styles.panelInner}>
          <div className={styles.pageHeader}>
            <div className={styles.pageHeaderMeta}>
              <span className={`stamp stamp-${node.cache_status}`}>
                {node.cache_status === 'hit' ? 'HIT'
                  : node.cache_status === 'warming' ? 'WARMING'
                  : 'COLD'}
              </span>
              <span className={styles.pageRange}>
                pp. {node.page_start}–{node.page_end}
              </span>
            </div>
            <h2 className={styles.pageTitle}>{node.title}</h2>
          </div>
          <EmptyState status={node.cache_status} />
        </div>
      </div>
    )
  }

  const s = node.summary

  return (
    <div className={styles.panel}>
      <div className={styles.panelInner}>
        {/* Header */}
        <div className={styles.pageHeader}>
          <div className={styles.pageHeaderMeta}>
            <span className="stamp stamp-hit animate-stamp">HIT</span>
            <span className={styles.pageRange}>
              pp. {node.page_start}–{node.page_end}
            </span>
          </div>
          <h2 className={styles.pageTitle}>{node.title}</h2>
        </div>

        {/* Core concept */}
        <section className={styles.section} aria-labelledby={`cc-${node.id}`}>
          <div className={styles.sectionLabel} id={`cc-${node.id}`}>
            Core Concept
          </div>
          <MultiParagraph text={s.core_concept} className={styles.coreConcept} />
        </section>

        {/* Key definitions */}
        {s.key_definitions && s.key_definitions.length > 0 && (
          <section className={styles.section} aria-labelledby={`kd-${node.id}`}>
            <div className={styles.sectionLabel} id={`kd-${node.id}`}>
              Key Definitions
            </div>
            <dl className={styles.defGrid}>
              {s.key_definitions.map((def, i) => (
                <div key={i} className={styles.defCard}>
                  <dt className={styles.defTerm}>{def.term}</dt>
                  <dd className={styles.defBody}>{def.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Critical formulas */}
        {s.critical_formulas && s.critical_formulas.length > 0 && (
          <section className={styles.section} aria-labelledby={`cf-${node.id}`}>
            <div className={styles.sectionLabel} id={`cf-${node.id}`}>
              Critical Formulas &amp; Principles
            </div>
            <ul className={styles.formulaList} role="list">
              {s.critical_formulas.map((f, i) => (
                <li key={i} className={styles.formulaItem}>{f}</li>
              ))}
            </ul>
          </section>
        )}

        {/* High-yield exam question */}
        {s.exam_question && s.exam_question.question && (
          <section className={`${styles.section} ${styles.examSection}`} aria-labelledby={`eq-${node.id}`}>
            <div className={styles.sectionLabel} id={`eq-${node.id}`}>
              High-Yield Exam Question
            </div>
            <div className={styles.examCallout}>
              <div className={styles.examCalloutInner}>
                <p className={styles.examQ}>{s.exam_question.question}</p>
                <details className={styles.examAnswer}>
                  <summary>Reveal answer</summary>
                  <MultiParagraph text={s.exam_question.answer} className={styles.answerBody} />
                </details>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
