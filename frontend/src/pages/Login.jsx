import { useState } from 'react'
import {
  ShieldCheck, Eye, EyeOff, ArrowRight,
  Mail, LockKeyhole, User, LoaderCircle
} from 'lucide-react'
import api from '../services/api'
import './Auth.css'

export default function Login({ onLogin }) {
  const [register, setRegister] = useState(false)
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (loading) return

    setLoading(true)
    setError('')

    try {
      if (register) {
        await api.post('/auth/register', {
          name, email, password
        })
      }

      const { data } = await api.post('/auth/login', {
        email, password
      })

      onLogin(data)
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(
        typeof detail === 'string'
          ? detail
          : 'Unable to continue. Check your details and connection.'
      )
    } finally {
      setLoading(false)
    }
  }

  function switchMode() {
    setRegister(v => !v)
    setError('')
    setPassword('')
    setShow(false)
  }

  return (
    <div className="auth-layout">
      <section className="auth-visual">
        <div className="auth-brand">
          <ShieldCheck size={30} />
          <span>CyberShield <span className="brand-ai">AI</span></span>
        </div>

        <div className="auth-hero">
          <div className="security-visual" aria-hidden="true">
            <div className="radar-ring ring-one" />
            <div className="radar-ring ring-two" />
            <div className="radar-ring ring-three" />
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />

            <div className="shield-orb">
              <ShieldCheck size={100} strokeWidth={1.3} />
            </div>
          </div>
        </div>
      </section>

      <section className="auth-content">
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-symbol">
            <ShieldCheck size={32} />
          </div>

          <div className="auth-kicker">SECURITY WORKSPACE</div>

          <h1>
            {register ? 'Create account' : 'Welcome back'}
          </h1>

          <p>
            {register
              ? 'Create your CyberShield AI account.'
              : 'Sign in to continue to your dashboard.'}
          </p>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          {register && (
            <label>
              Full name
              <div className="auth-input">
                <User size={19} />
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                />
              </div>
            </label>
          )}

          <label>
            Email address
            <div className="auth-input">
              <Mail size={19} />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                required
              />
            </div>
          </label>

          <label>
            Password
            <div className="auth-input">
              <LockKeyhole size={19} />
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={register ? 'Minimum 12 characters' : 'Enter your password'}
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={register ? 12 : 1}
                maxLength={128}
                required
              />

              <button
                type="button"
                className="password-toggle"
                aria-label={show ? 'Hide password' : 'Show password'}
                onClick={() => setShow(v => !v)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle className="auth-spinner" size={19} />
                Authenticating...
              </>
            ) : (
              <>
                {register ? 'Create account' : 'Sign in'}
                <ArrowRight size={19} />
              </>
            )}
          </button>

          <div className="auth-switch">
            {register
              ? 'Already have an account?'
              : "Don't have an account?"}

            <button
              type="button"
              disabled={loading}
              onClick={switchMode}
            >
              {register ? 'Sign in' : 'Create account'}
            </button>
          </div>

          <div className="auth-note">
            <LockKeyhole size={14} />
            Passwords protected with Argon2 hashing
          </div>
        </form>
      </section>
    </div>
  )
}
