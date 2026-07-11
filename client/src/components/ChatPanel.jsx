import { useState, useRef, useEffect } from 'react'
import api from '../lib/api'
import styles from './ChatPanel.module.css'

function parseInlineMarkdown(text) {
  if (!text) return '';
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

function MessageFormatter({ content }) {
  if (!content) return null;
  const blocks = content.split('\n\n');
  return (
    <>
      {blocks.map((block, idx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;
        
        // Unordered list
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ')) {
          const items = trimmed.split('\n').map(line => line.replace(/^([-*•]|\u2022)\s+/, ''));
          return (
            <ul key={idx} style={{ paddingLeft: '20px', margin: '8px 0', listStyleType: 'disc' }}>
              {items.map((item, i) => (
                <li key={i} style={{ marginBottom: '4px' }}>{parseInlineMarkdown(item)}</li>
              ))}
            </ul>
          );
        }
        
        // Ordered list
        if (/^\d+\.\s+/.test(trimmed)) {
          const items = trimmed.split('\n').map(line => line.replace(/^\d+\.\s+/, ''));
          return (
            <ol key={idx} style={{ paddingLeft: '20px', margin: '8px 0', listStyleType: 'decimal' }}>
              {items.map((item, i) => (
                <li key={i} style={{ marginBottom: '4px' }}>{parseInlineMarkdown(item)}</li>
              ))}
            </ol>
          );
        }

        // Paragraph
        return (
          <p key={idx} style={{ margin: '8px 0', lineHeight: '1.6' }}>
            {parseInlineMarkdown(trimmed)}
          </p>
        );
      })}
    </>
  );
}

export default function ChatPanel({ docId, treeData = [] }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef(null)

  // Scroll to bottom when messages change
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, loading])

  // Get dynamic example questions based on the outline tree
  const exampleQuestions = useRef([])
  if (exampleQuestions.current.length === 0 && treeData.length > 0) {
    const leaves = []
    const traverse = (list) => {
      for (const node of list) {
        if (!node.children || node.children.length === 0) {
          if (node.title) leaves.push(node)
        } else {
          traverse(node.children)
        }
      }
    }
    traverse(treeData)
    
    if (leaves.length > 0) {
      exampleQuestions.current.push(`Can you explain the core concepts in "${leaves[0].title}"?`)
    }
    if (leaves.length > 1) {
      exampleQuestions.current.push(`What are the key definitions and formulas in "${leaves[1].title}"?`)
    }
    if (leaves.length > 2) {
      exampleQuestions.current.push(`Provide a high-yield exam preparation summary for "${leaves[2].title}".`)
    }
    if (leaves.length > 1) {
      exampleQuestions.current.push(`What is the difference between "${leaves[0].title}" and "${leaves[1].title}"?`)
    }
  }

  // Fallbacks if no treeData loaded yet
  const displayExamples = exampleQuestions.current.length > 0 ? exampleQuestions.current : [
    "Can you explain the main concepts in this textbook?",
    "What are the critical definitions I need to know?",
    "Provide a summary of the most exam-relevant chapters.",
    "What are the key formulas from the textbook?"
  ]

  const submitMessage = async (text) => {
    if (!text.trim() || loading) return

    const userMsg = { role: 'user', content: text }
    setMessages((prev) => [...prev, userMsg])
    setLoading(true)

    try {
      // Structure the history correctly for backend (matching ChatMessage schemas)
      const chatHistory = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }))

      const { data } = await api.post(`/documents/${docId}/chat`, {
        message: userMsg.content,
        history: chatHistory,
      })

      const botMsg = { role: 'assistant', content: data.response, citations: data.citations }
      setMessages((prev) => [...prev, botMsg])
    } catch (err) {
      const errorMsg = {
        role: 'assistant',
        content: 'Error: Failed to fetch chat response from the textbook pipeline.',
      }
      setMessages((prev) => [...prev, errorMsg])
    } finally {
      setLoading(false)
    }
  }

  const handleSend = (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return
    submitMessage(input)
    setInput('')
  }

  return (
    <div className={styles.chatContainer}>
      <div className={styles.messagesArea}>
        {messages.length === 0 ? (
          <div className={styles.emptyStateContainer}>
            <div className={styles.emptyStateBox}>
              <div className={styles.emptyStateTicks} />
              <div className={styles.emptyStateHeader}>
                <span className={styles.emptyGlyph}>💬</span>
                <h3 className={styles.emptyHeading}>Ask PDF Query Desk</h3>
              </div>
              <p className={styles.emptyBody}>
                Type a custom question or select one of the dynamically prepared outline questions below to retrieve relevant pages and consult your study cache:
              </p>
              <div className={styles.examplesGrid}>
                {displayExamples.map((ex, i) => (
                  <button
                    key={i}
                    className={styles.exampleBtn}
                    onClick={() => submitMessage(ex)}
                    disabled={loading}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isUser = msg.role === 'user'
            return (
              <div
                key={index}
                className={`${styles.msgRow} ${isUser ? styles.msgRowUser : ''}`}
              >
                <div className={styles.roleArea}>
                  <span
                    className={`${styles.roleStamp} ${isUser ? styles.roleStampUser : styles.roleStampCache}`}
                  >
                    {isUser ? 'USER' : 'CACHE'}
                  </span>
                </div>
                <div className={styles.bubble}>
                  <div className={styles.bubbleBottomTicks} />
                  <div className={isUser ? styles.textUser : styles.textCache}>
                    {isUser ? msg.content : <MessageFormatter content={msg.content} />}
                  </div>
                  {!isUser && msg.citations && (
                    <div className={styles.citationArea}>
                      <span className={styles.citationStamp}>
                        CONTEXT: {msg.citations}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )
          })
        )}

        {loading && (
          <div className={styles.msgRow}>
            <div className={styles.roleArea}>
              <span className={`${styles.roleStamp} ${styles.roleStampCache}`}>
                CACHE
              </span>
            </div>
            <div className={styles.bubble}>
              <div className={styles.bubbleBottomTicks} />
              <div className={styles.typingIndicator}>
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={styles.dot} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} className={styles.footer}>
        <div className={styles.inputRow}>
          <input
            type="text"
            className={styles.msgInput}
            placeholder="Query the textbook..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
          />
          <button
            type="submit"
            className={styles.sendBtn}
            disabled={loading || !input.trim()}
          >
            ASK
          </button>
        </div>
      </form>
    </div>
  )
}
