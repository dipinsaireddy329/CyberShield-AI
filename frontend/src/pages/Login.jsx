import { useState } from 'react'
import { ShieldCheck, Eye, EyeOff, ArrowRight } from 'lucide-react'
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
      setError(typeof detail === 'string'
        ? detail
        : 'Please check your details and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-layout">
      <section className="auth-visual">
        <div className="auth-brand">
          <ShieldCheck size={30}/>
          CyberShield AI
        </div>

        <div className="auth-hero">
          <div className="shield-orb">
            <ShieldCheck size={110} strokeWidth={1.2}/>
          </div>

          <h1>Intelligence meets<br/>security.</h1>

          <p>Machine learning-powered network threat
          detection, designed for a safer digital world.</p>

          <div className="auth-stats">
            <div><strong>95.84%</strong><span>Test accuracy</span></div>
            <div><strong>5</strong><span>ML models</span></div>
            <div><strong>6</strong><span>Traffic classes</span></div>
          </div>
        </div>

        <small>CyberShield AI · Network Intelligence</small>
      </section>

      <section className="auth-content">
        <form className="auth-form" onSubmit={submit}>

          <div className="auth-symbol">
            <ShieldCheck size={30}/>
          </div>

          <h1>{register ? 'Create your account' : 'Welcome back'}</h1>

          <p>{register
            ? 'Get started with CyberShield AI.'
            : 'Sign in to your security workspace.'}</p>

          {error && <div className="auth-error">{error}</div>}

          {register && (
            <label>
              Full name
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Enter your name"
                minLength={2}
                maxLength={100}
                autoComplete="name"
                required
              />
            </label>
          )}

          <label>
            Email address
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <div className="password-field">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={register
                  ? 'At least 12 characters'
                  : 'Enter your password'}
                minLength={register ? 12 : 1}
                maxLength={128}
                autoComplete={register
                  ? 'new-password' : 'current-password'}
                required
              />
              <button type="button"
                aria-label={show ? 'Hide password' : 'Show password'}
                onClick={() => setShow(!show)}>
                {show ? <EyeOff size={19}/> : <Eye size={19}/>}
              </button>
            </div>
          </label>

          <button className="auth-submit" disabled={loading}>
            {loading ? 'Please wait...' :
              register ? 'Create account' : 'Sign in'}
            <ArrowRight size={18}/>
          </button>

          <div className="auth-switch">
            {register ? 'Already have an account?' : 'New to CyberShield?'}
            <button type="button" onClick={() => {
              setRegister(!register)
              setError('')
              setPassword('')
            }}>
              {register ? 'Sign in' : 'Create account'}
            </button>
          </div>

          <div className="auth-note">
            Passwords protected with Argon2 hashing
          </div>
        </form>
      </section>
    </div>
  )
}
