import { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Loader, AlertCircle, RefreshCw } from 'lucide-react'
import useDocStore from '../store/docStore'
import TreeOutline from '../components/TreeOutline'
import SummaryPanel from '../components/SummaryPanel'
import ChatPanel from '../components/ChatPanel'
import styles from './StudyPage.module.css'

/* ── Find a node by id in the tree ─────────────────────────────────────────── */
function findNodeById(nodes, id) {
  for (const node of nodes) {
    if (node.id === id) return node
    if (node.children && node.children.length > 0) {
      const found = findNodeById(node.children, id)
      if (found) return found
    }
  }
  return null
}

/* ── Signature trace animation ───────────────────────────────────────────────
   A thin signal-colored line traces from the active tree node button (left pane)
   across to the right pane and terminates by stamping HIT.
   
   Implementation: we grab the DOM position of the tree node button and the
   right panel, draw an SVG line in an overlay, animate stroke-dashoffset,
   then fade out. Respects prefers-reduced-motion.
   ─────────────────────────────────────────────────────────────────────────── */
function TraceAnimation({ nodeId, bodyRef, onComplete }) {
  const [path, setPath] = useState(null)
  const [phase, setPhase] = useState('draw')

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (!nodeId || !bodyRef.current || prefersReducedMotion) {
      onComplete()
      return
    }

    // Find the tree node button element
    const nodeBtn = document.getElementById(`tree-node-${nodeId}`)
    const bodyEl = bodyRef.current
    if (!nodeBtn || !bodyEl) { onComplete(); return }

    const bodyRect = bodyEl.getBoundingClientRect()
    const btnRect = nodeBtn.getBoundingClientRect()

    // Start: right edge of tree node button, middle height
    const startX = btnRect.right - bodyRect.left
    const startY = btnRect.top + btnRect.height / 2 - bodyRect.top

    // End: left edge of right panel + small offset, same height
    const endX = bodyRect.width * 0.45  // approx where left pane ends
    const endY = startY
    const finalX = bodyRect.width - 40
    const finalY = 60

    // Build path: horizontal then diagonal to top-right of summary panel
    const d = `M ${startX} ${startY} L ${endX + 60} ${endY} L ${finalX} ${finalY}`
    setPath(d)

    // Phase 1: draw (600ms), Phase 2: fade (300ms), then done
    const t1 = setTimeout(() => setPhase('fade'), 700)
    const t2 = setTimeout(() => onComplete(), 1050)
    return () => { clearTimeout(t1); clearTimeout(t2) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId])

  if (!path) return null

  return (
    <div className={styles.traceOverlay} aria-hidden="true">
      <svg className={styles.traceSvg}>
        <path
          d={path}
          stroke="var(--signal)"
          strokeWidth="1.5"
          fill="none"
          strokeDasharray="800"
          strokeDashoffset={phase === 'draw' ? '0' : '800'}
          opacity={phase === 'fade' ? '0' : '0.85'}
          style={{
            transition:
              phase === 'draw'
                ? 'stroke-dashoffset 0.6s cubic-bezier(0.4,0,0.2,1)'
                : 'opacity 0.35s ease, stroke-dashoffset 0.35s ease',
            strokeDashoffset: phase === 'draw' ? '0' : '-800',
          }}
        />
        {/* Terminal dot */}
        <circle
          cx={800 - 40}
          cy={60}
          r="3"
          fill="var(--signal)"
          opacity={phase === 'draw' ? '0.9' : '0'}
          style={{ transition: 'opacity 0.3s ease' }}
        />
      </svg>
    </div>
  )
}

/* ── Main study page ─────────────────────────────────────────────────────────── */
export default function StudyPage() {
  const { docId } = useParams()
  const navigate = useNavigate()
  const { activeDoc, loadingDoc, fetchDocument } = useDocStore()
  const [selectedId, setSelectedId] = useState(null)
  const [error, setError] = useState(null)
  const [traceNodeId, setTraceNodeId] = useState(null)
  const [activeTab, setActiveTab] = useState('summary') // 'summary' | 'chat'
  const bodyRef = useRef(null)

  const load = useCallback(async () => {
    try {
      await fetchDocument(docId)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load document.')
    }
  }, [docId, fetchDocument])

  useEffect(() => { load() }, [load])

  // Poll while processing
  useEffect(() => {
    if (!activeDoc) return
    const isProcessing =
      activeDoc.status === 'processing_structure' ||
      activeDoc.status === 'processing_summaries'
    if (!isProcessing) return
    const interval = setInterval(load, 5000)
    return () => clearInterval(interval)
  }, [activeDoc, load])

  const selectedNode =
    selectedId && activeDoc?.tree_data
      ? findNodeById(activeDoc.tree_data, selectedId)
      : null

  // Called by TreeOutline when a node transitions to 'hit'
  const handleHit = useCallback((nodeId) => {
    setTraceNodeId(nodeId)
  }, [])

  const clearTrace = useCallback(() => {
    setTraceNodeId(null)
  }, [])

  if (loadingDoc && !activeDoc) {
    return (
      <div className={styles.centered}>
        <Loader size={22} className="animate-spin" style={{ color: 'var(--signal)' }} />
        Loading document…
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.centered}>
        <AlertCircle size={22} style={{ color: 'var(--flag)' }} />
        {error}
        <button className="btn btn-ghost" onClick={() => navigate('/dashboard')} style={{ fontSize: '13px' }}>
          <ArrowLeft size={13} />
          Back to dashboard
        </button>
      </div>
    )
  }

  const isProcessing =
    activeDoc?.status === 'processing_structure' ||
    activeDoc?.status === 'processing_summaries'

  return (
    <div className={styles.root}>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <button
            className="btn btn-ghost"
            onClick={() => navigate('/dashboard')}
            style={{ padding: '5px 10px', gap: '5px', fontSize: '12px' }}
          >
            <ArrowLeft size={12} />
            Dashboard
          </button>
        </div>

        <div className={styles.docInfo}>
          <span className={styles.docNameMono}>{activeDoc?.pdf_name}</span>
          {isProcessing && (
            <span className={`stamp stamp-${activeDoc?.status}`}>
              <Loader size={8} className="animate-spin" />
              {activeDoc?.status === 'processing_structure' ? 'MAPPING' : 'WARMING'}
            </span>
          )}
          {activeDoc?.status === 'complete' && (
            <span className="stamp stamp-complete">CACHED</span>
          )}
          {activeDoc?.status === 'failed' && (
            <span className="stamp stamp-failed">FAILED</span>
          )}
        </div>

        <button
          className="btn btn-ghost"
          onClick={load}
          aria-label="Refresh document"
          style={{ padding: '5px 8px' }}
        >
          <RefreshCw size={12} />
        </button>
      </header>

      {/* ── Two-pane body ───────────────────────────────────────────────── */}
      <div className={styles.body} ref={bodyRef}>
        {/* Signature trace animation overlay */}
        {traceNodeId && (
          <TraceAnimation
            nodeId={traceNodeId}
            bodyRef={bodyRef}
            onComplete={clearTrace}
          />
        )}

        {/* Left: dense outline */}
        <aside className={styles.sidebar} aria-label="Document memory map">
          <div className={styles.sidebarHeader}>
            <span className={styles.sidebarLabel}>Memory map</span>
          </div>
          <TreeOutline
            treeData={activeDoc?.tree_data || []}
            activeId={selectedId}
            onSelect={(node) => setSelectedId(node.id)}
            onHit={handleHit}
          />
        </aside>

        {/* Right: notebook page */}
        <main className={styles.content} aria-label="Section content">
          <div className={styles.tabHeader}>
            <button
              className={`${styles.tabBtn} ${activeTab === 'summary' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('summary')}
            >
              SUMMARY
            </button>
            <button
              className={`${styles.tabBtn} ${activeTab === 'chat' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('chat')}
            >
              ASK PDF
            </button>
          </div>
          <div className={styles.tabContent}>
            {activeTab === 'summary' ? (
              <SummaryPanel node={selectedNode} />
            ) : (
              <ChatPanel docId={docId} treeData={activeDoc?.tree_data || []} />
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
