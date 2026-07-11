import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import useDocStore from '../store/docStore'
import UploadZone from '../components/UploadZone'
import styles from './DashboardPage.module.css'

/* Stamp label for document status */
function StatusStamp({ status }) {
  const labels = {
    processing_structure: 'MAPPING',
    processing_summaries: 'WARMING',
    complete: 'CACHED',
    failed: 'FAILED',
  }
  return (
    <span className={`stamp stamp-${status}`}>
      {status === 'processing_structure' || status === 'processing_summaries' ? (
        <Loader size={8} className="animate-spin" />
      ) : null}
      {labels[status] || status.toUpperCase()}
    </span>
  )
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  return `${Math.floor(hr / 24)}d ago`
}

export default function DashboardPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { documents, loadingList, fetchDocuments } = useDocStore()

  useEffect(() => {
    fetchDocuments()
    const id = setInterval(fetchDocuments, 8000)
    return () => clearInterval(id)
  }, [fetchDocuments])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const processingCount = documents.filter(
    (d) =>
      d.status === 'processing_structure' || d.status === 'processing_summaries'
  ).length

  return (
    <div className={styles.root}>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.brandGlyph}>CC</span>
          <span className={styles.brandName}>CacheCourse</span>
        </div>
        <div className={styles.headerRight}>
          {processingCount > 0 && (
            <span className={styles.processingBadge}>
              <Loader size={10} className="animate-spin" />
              {processingCount} pipeline{processingCount > 1 ? 's' : ''} running
            </span>
          )}
          <span className={styles.userEmail}>{user?.email}</span>
          <button
            className="btn btn-ghost"
            onClick={handleLogout}
            aria-label="Log out"
            style={{ padding: '6px 12px', gap: '6px', fontSize: '13px' }}
          >
            <LogOut size={13} />
            Log out
          </button>
        </div>
      </header>

      <main className={styles.main}>
        {/* ── Upload section ──────────────────────────────────────────── */}
        <div className={styles.uploadSection}>
          <div>
            <span className={styles.sectionEyebrow}>Document intake</span>
            <h1 className={styles.pageTitle}>Memory bank</h1>
            <p className={styles.pageDesc}>
              Drop a textbook PDF into the intake slot. CacheCourse maps its
              structure with Gemini, then warms every exam-relevant section
              into the cache with Groq.
            </p>
          </div>
          <UploadZone />
        </div>

        {/* ── Documents section ────────────────────────────────────────── */}
        <div className={styles.docsSection}>
          <div className={styles.docsSectionHeader}>
            <h2 className={styles.docsTitle}>Cached documents</h2>
            <span className={styles.docCount}>
              {documents.length} document{documents.length !== 1 ? 's' : ''}
            </span>
          </div>

          {loadingList && documents.length === 0 ? (
            <div className={styles.loadingRow}>
              <Loader size={14} className="animate-spin" />
              Reading cache index…
            </div>
          ) : documents.length === 0 ? (
            <div className={styles.emptyDocs}>
              <span className={styles.emptyDocsGlyph}>□</span>
              <p className={styles.emptyDocsText}>
                No documents on the table yet — upload a PDF to start mapping it.
              </p>
            </div>
          ) : (
            <ul className={styles.docList}>
              {documents.map((doc) => (
                <li key={doc.id} className={styles.docItem}>
                  <button
                    className={styles.docCard}
                    data-status={doc.status}
                    onClick={() => navigate(`/study/${doc.id}`)}
                    aria-label={`Open ${doc.pdf_name}`}
                  >
                    <div className={styles.docCardTab} aria-hidden="true" />
                    <div className={styles.docMain}>
                      <span className={styles.docName}>{doc.pdf_name}</span>
                      <span className={styles.docTime}>{timeAgo(doc.upload_date)}</span>
                    </div>
                    <div className={styles.docStatusArea}>
                      <StatusStamp status={doc.status} />
                      {doc.status === 'failed' && doc.error && (
                        <span className={styles.errorNote}>
                          {doc.error.slice(0, 50)}
                        </span>
                      )}
                    </div>
                    <span className={styles.docArrow} aria-hidden="true">→</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  )
}
