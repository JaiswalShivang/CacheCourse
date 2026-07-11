import { useState, useCallback, useRef } from 'react'
import { AlertCircle, Loader } from 'lucide-react'
import useDocStore from '../store/docStore'
import styles from './UploadZone.module.css'

export default function UploadZone() {
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)
  const uploadDocument = useDocStore((s) => s.uploadDocument)
  const inputRef = useRef(null)

  const handleFile = useCallback(
    async (file) => {
      if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
        setError('Only PDF files are accepted in this intake slot.')
        return
      }
      setError(null)
      setSuccess(false)
      setProgress(0)
      try {
        await uploadDocument(file, setProgress)
        setSuccess(true)
        setProgress(null)
        setTimeout(() => setSuccess(false), 4000)
      } catch (err) {
        setError(err.response?.data?.detail || 'Upload failed — try again.')
        setProgress(null)
      }
    },
    [uploadDocument]
  )

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    handleFile(file)
  }

  const onInputChange = (e) => {
    handleFile(e.target.files[0])
    e.target.value = ''
  }

  const openFilePicker = () => inputRef.current?.click()

  return (
    <div
      className={`${styles.zone} ${dragging ? styles.zoneDragOver : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      role="region"
      aria-label="PDF upload intake slot"
    >
      {/* Bottom corner ticks */}
      <div className={styles.zoneBottomTicks} aria-hidden="true" />

      <input
        ref={inputRef}
        id="pdf-upload-input"
        type="file"
        accept=".pdf"
        className={styles.fileInput}
        onChange={onInputChange}
        aria-label="Select PDF file"
      />

      {progress !== null ? (
        /* Uploading state */
        <>
          <div className={styles.slotInner} style={{ cursor: 'default' }}>
            <Loader size={16} className="animate-spin" style={{ color: 'var(--signal)', flexShrink: 0 }} />
            <div className={styles.slotLabel}>
              <span className={styles.slotInstruction}>Transmitting — {progress}%</span>
              <span className={styles.slotSub}>Structure extraction begins immediately after upload</span>
            </div>
          </div>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: `${progress}%` }} />
          </div>
        </>
      ) : success ? (
        /* Success state */
        <div className={styles.slotInner} style={{ cursor: 'default' }}>
          <span className="stamp stamp-warming" style={{ fontSize: '10px', letterSpacing: '0.1em' }}>
            PIPELINE STARTED
          </span>
          <div className={styles.slotLabel}>
            <span className={styles.slotInstruction}>Document ingested</span>
            <span className={styles.slotSub}>
              Gemini is mapping the structure — check the list below for progress
            </span>
          </div>
        </div>
      ) : (
        /* Default state — intake slot */
        <div
          className={styles.slotInner}
          onClick={openFilePicker}
          onKeyDown={(e) => e.key === 'Enter' && openFilePicker()}
          role="button"
          tabIndex={0}
          aria-label="Click or drop a PDF to upload"
        >
          <div className={styles.slotLabel}>
            <span className={styles.slotInstruction}>
              {dragging ? '↓ Release to intake' : '⊕ Drop PDF or click to browse'}
            </span>
            <span className={styles.slotSub}>PDF only · max 50 MB</span>
          </div>
          <button
            type="button"
            className={styles.slotBtn}
            onClick={(e) => { e.stopPropagation(); openFilePicker() }}
            tabIndex={-1}
            aria-hidden="true"
          >
            SELECT FILE
          </button>
        </div>
      )}

      {error && (
        <div className={styles.statusRow} style={{ color: 'var(--flag)', borderTopColor: 'var(--flag-dim)' }}>
          <AlertCircle size={12} />
          {error}
        </div>
      )}
    </div>
  )
}
