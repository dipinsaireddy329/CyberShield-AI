import { useEffect, useState } from 'react'
import { Play, Square, Activity, ShieldAlert, ShieldCheck } from 'lucide-react'
import api from '../services/api'
import './Detection.css'
import './Batch.css'
import './Simulation.css'

const models = {
  stack: 'Hybrid Stacking',
  rf: 'Random Forest',
  gb: 'Gradient Boosting',
  xgb: 'XGBoost',
  ada: 'AdaBoost'
}

export default function Simulation() {
  const [running, setRunning] = useState(false)
  const [events, setEvents] = useState([])
  const [model, setModel] = useState('stack')
  const [speed, setSpeed] = useState(1500)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!running) return

    const controller = new AbortController()
    let timer
    let count = 0

    async function detect() {
      try {
        const { data: sample } = await api.get('/sample', {
          params: { label: 'Random' },
          signal: controller.signal
        })

        const { data: result } = await api.post('/predict', {
          model,
          source: 'simulation',
          features: sample.features
        }, { signal: controller.signal })

        if (controller.signal.aborted) return

        count += 1

        setEvents(old => [{
          id: count,
          time: new Date().toLocaleTimeString(),
          actual: sample.actual_label,
          prediction: result.prediction,
          confidence: result.confidence,
          threat: result.is_threat
        }, ...old])

        if (count >= 100) {
          setRunning(false)
          return
        }

        timer = setTimeout(detect, speed)

      } catch {
        if (!controller.signal.aborted) {
          setError('Simulation interrupted. Check backend connection.')
          setRunning(false)
        }
      }
    }

    detect()

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [running, model, speed])

  const threats = events.filter(e => e.threat).length
  const normal = events.length - threats
  const correct = events.filter(
    e => e.actual === e.prediction
  ).length

  const accuracy = events.length
    ? (correct / events.length * 100).toFixed(2)
    : '—'

  return (
    <div>
      <div className="simulation-heading">
        <div>
          <h1>Traffic Simulation</h1>
          <p>Continuous AI-powered network traffic replay.</p>
        </div>

        <span className={`simulation-status ${running ? 'running' : ''}`}>
          {running ? '● Simulation running' : '● Simulation stopped'}
        </span>
      </div>

      <section className="card simulation-controls">
        <h3>Simulation Controls</h3>
        <p>Replay recorded UNR-IDD test samples.</p>

        <div className="simulation-settings">
          <label>
            Detection Model
            <select value={model} disabled={running}
              onChange={e => setModel(e.target.value)}>
              {Object.entries(models).map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>

          <label>
            Replay Interval
            <select value={speed} disabled={running}
              onChange={e => setSpeed(Number(e.target.value))}>
              <option value={3000}>Slow — 3 seconds</option>
              <option value={1500}>Normal — 1.5 seconds</option>
              <option value={500}>Fast — 0.5 seconds</option>
            </select>
          </label>
        </div>

        <div className="detect-actions">
          <button className="detect-button" disabled={running}
            onClick={() => {
              setEvents([])
              setError('')
              setRunning(true)
            }}>
            <Play size={18}/> Start Simulation
          </button>

          <button className="simulation-stop"
            disabled={!running}
            onClick={() => setRunning(false)}>
            <Square size={18}/> Stop
          </button>
        </div>

        {error && <p className="detect-error">{error}</p>}
      </section>

      <div className="stats simulation-stats">
        {[
          ['Analyzed Records', events.length, Activity, '#007aff'],
          ['Detected Threats', threats, ShieldAlert, '#ff3b30'],
          ['Normal Traffic', normal, ShieldCheck, '#248a3d'],
          ['Replay Accuracy', accuracy === '—' ? accuracy : accuracy + '%',
            Activity, '#5856d6']
        ].map(([name, value, Icon, color]) => (
          <article className="card" key={name}>
            <div className="card-icon" style={{color}}>
              <Icon size={23}/>
            </div>
            <p>{name}</p>
            <h2>{value}</h2>
          </article>
        ))}
      </div>

      <section className="card">
        <h3>Network Detection Feed</h3>
        <p>Recorded traffic replay · Maximum 100 samples per run</p>

        <div className="batch-table-wrap">
          <table className="batch-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actual</th>
                <th>Prediction</th>
                <th>Confidence</th>
                <th>Status</th>
                <th>Verification</th>
              </tr>
            </thead>

            <tbody>
              {events.slice(0, 20).map(event => (
                <tr key={event.id}>
                  <td>{event.time}</td>
                  <td>{event.actual}</td>
                  <td>{event.prediction}</td>
                  <td>{event.confidence}%</td>
                  <td style={{
                    color: event.threat ? '#ff3b30' : '#248a3d'
                  }}>
                    {event.threat ? 'Threat' : 'Normal'}
                  </td>
                  <td>{event.actual === event.prediction
                    ? 'Correct' : 'Incorrect'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!events.length && (
          <div className="simulation-empty">
            <Activity size={45}/>
            <h3>No traffic analyzed yet</h3>
            <p>Start the simulation to begin detection.</p>
          </div>
        )}
      </section>

      <p className="simulation-note">
        Simulation uses recorded test samples, which may repeat.
        It does not capture live network traffic.
      </p>
    </div>
  )
}
