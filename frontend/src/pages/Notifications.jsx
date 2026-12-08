import { useState } from 'react'
import { Bell, ShieldAlert, X } from 'lucide-react'
import api from '../services/api'
import './Premium.css'

export default function Notifications() {
  const [open, setOpen] = useState(false)
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function toggle() {
    if (open) {
      setOpen(false)
      return
    }

    setOpen(true)
    setLoading(true)
    setError('')

    try {
      const { data } = await api.get('/history', {
        params: { limit: 50 }
      })

      setEvents(
        data.records.filter(r => r.is_threat).slice(0, 8)
      )
    } catch {
      setError('Unable to load recent threats')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="notification-wrapper">

      <button className="notification-button"
        aria-label="Threat notifications"
        aria-expanded={open}
        onClick={toggle}>
        <Bell size={19}/>
      </button>

      {open && (
        <section className="notification-popup">
          <div className="notification-heading">
            <h3>Threat Notifications</h3>
            <button aria-label="Close notifications"
              onClick={() => setOpen(false)}>
              <X size={20}/>
            </button>
          </div>

          <p>Recent saved threat detections</p>

          {loading && <p>Loading...</p>}
          {error && <p role="alert">{error}</p>}

          {!loading && !error && !events.length && (
            <p>No recent threats recorded.</p>
          )}

          {!loading && !error && events.map(event => (
            <article className="notification-event" key={event.id}>
              <ShieldAlert size={22} color="#ff3b30"/>

              <div>
                <strong>{event.prediction} detected</strong>
                <small>
                  Confidence: {event.confidence}%
                </small>
                <small>
                  {new Date(event.created_at).toLocaleString()}
                </small>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  )
}
