import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { AlertCircle } from 'lucide-react'
import styles from './AuthPage.module.css'

export default function AuthPage({ mode = 'login' }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const { login, register } = useAuth()
  const navigate = useNavigate()

  const isLogin = mode === 'login'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      if (isLogin) {
        await login(email, password)
      } else {
        await register(email, password)
      }
      navigate('/dashboard')
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          (isLogin ? 'Authentication failed.' : 'Registration failed.')
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.root}>
      <div className={styles.card} role="main">
        {/* Bottom corner ticks — top ticks are on .card::before/::after */}
        <div className={styles.cardBottomTicks} aria-hidden="true" />

        {/* Spec-number eyebrow — looks like a technical form ID */}
        <div>
          <div className={styles.specEyebrow}>
            {isLogin ? 'CC-AUTH-001 / session restore' : 'CC-AUTH-002 / new allocation'}
          </div>
          <h1 className={styles.heading}>
            {isLogin ? 'Load session' : 'Allocate cache'}
          </h1>
          <p className={styles.sub}>
            {isLogin
              ? 'Authenticate to access your study cache and resume where you left off.'
              : 'Initialize a new cache slot. Your documents are stored and indexed to your account.'}
          </p>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label htmlFor="auth-email" className={styles.label}>
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              className="input-underline"
              placeholder="you@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="auth-password" className={styles.label}>
              {isLogin ? 'Password' : 'Password — 8 characters minimum'}
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
              minLength={8}
              className="input-underline"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className={styles.errorRow} role="alert">
              <AlertCircle size={14} />
              {error}
            </div>
          )}

          <button
            id="auth-submit-btn"
            type="submit"
            className={styles.submitBtn}
            disabled={loading}
          >
            {loading
              ? 'Authenticating…'
              : isLogin
              ? 'Load session →'
              : 'Allocate cache slot →'}
          </button>
        </form>

        <p className={styles.switchLine}>
          {isLogin ? "Don't have an account? " : 'Already registered? '}
          <Link to={isLogin ? '/register' : '/login'}>
            {isLogin ? 'Create one' : 'Sign in'}
          </Link>
        </p>
      </div>
    </div>
  )
}
