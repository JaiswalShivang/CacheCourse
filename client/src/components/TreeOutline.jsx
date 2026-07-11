import { useState, useRef } from 'react'
import { ChevronRight, ChevronDown } from 'lucide-react'
import styles from './TreeOutline.module.css'

const TIER_LABEL = { 1: 'L1', 2: 'L2', 3: 'L3' }

/* Status stamp — stamped mono-type annotation, not a colored dot */
function StatusStamp({ status, isNew }) {
  if (!status) return null
  return (
    <span
      className={`stamp stamp-${status} ${isNew && status === 'hit' ? styles.stampHit : ''}`}
      title={`cache: ${status}`}
    >
      {status === 'hit' ? 'HIT'
        : status === 'warming' ? 'WARMING'
        : status === 'cold' ? 'COLD'
        : status.toUpperCase()}
    </span>
  )
}

function TreeNode({ node, depth, activeId, prevStatuses, onSelect, onHit }) {
  const [open, setOpen] = useState(depth < 1)
  const hasChildren = node.children && node.children.length > 0
  const isLeaf = !hasChildren
  const isActive = activeId === node.id
  const tierLabel = TIER_LABEL[node.level] || 'L3'

  // Detect a status transition to "hit" (for stamp animation)
  const prevStatus = prevStatuses?.current?.[node.id]
  const isNewHit = node.cache_status === 'hit' && prevStatus && prevStatus !== 'hit'

  // Store current status for next render comparison
  if (prevStatuses?.current) {
    prevStatuses.current[node.id] = node.cache_status
  }

  // Notify parent on hit transition (for trace animation)
  if (isNewHit && onHit) {
    onHit(node.id)
  }

  return (
    <li>
      <button
        className={`${styles.nodeBtn} ${isActive ? styles.active : ''} ${isLeaf ? styles.leaf : ''}`}
        style={{ paddingLeft: `${12 + depth * 16}px` }}
        onClick={() => {
          if (hasChildren) setOpen((o) => !o)
          if (isLeaf) onSelect(node)
        }}
        aria-expanded={hasChildren ? open : undefined}
        aria-current={isActive ? 'true' : undefined}
        id={`tree-node-${node.id}`}
      >
        {/* Tier tag */}
        <span className={styles.tierTag}>{tierLabel}</span>

        {/* Chevron */}
        {hasChildren ? (
          <span className={styles.chevron}>
            {open ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
          </span>
        ) : (
          <span className={styles.chevronSpacer} />
        )}

        {/* Title */}
        <span className={styles.nodeTitle}>{node.title}</span>

        {/* Status stamp — only on exam-relevant leaves */}
        {isLeaf && node.is_exam_relevant && (
          <span className={styles.statusArea}>
            <StatusStamp status={node.cache_status} isNew={isNewHit} />
          </span>
        )}
      </button>

      {hasChildren && open && (
        <ul className={styles.children}>
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              activeId={activeId}
              prevStatuses={prevStatuses}
              onSelect={onSelect}
              onHit={onHit}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export default function TreeOutline({ treeData, activeId, onSelect, onHit }) {
  // Track previous statuses to detect hit transitions
  const prevStatuses = useRef({})

  if (!treeData || treeData.length === 0) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyGlyph}>□</span>
        <p className={styles.emptyText}>
          No structure yet.{'\n'}Extractor is still running.
        </p>
      </div>
    )
  }

  return (
    <nav aria-label="Document outline" className={styles.nav}>
      <ul className={styles.root}>
        {treeData.map((node) => (
          <TreeNode
            key={node.id}
            node={node}
            depth={0}
            activeId={activeId}
            prevStatuses={prevStatuses}
            onSelect={onSelect}
            onHit={onHit}
          />
        ))}
      </ul>
    </nav>
  )
}
