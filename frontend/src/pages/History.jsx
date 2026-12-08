import { useEffect, useState } from 'react'
import { History as HistoryIcon, ShieldAlert,
  ShieldCheck, RefreshCw } from 'lucide-react'
import api from '../services/api'
import './Batch.css'
import './History.css'

const models = {
  stack: 'Hybrid Stacking',
  rf: 'Random Forest',
  gb: 'Gradient Boosting',
  xgb: 'XGBoost',
  ada: 'AdaBoost'
}

const sources = {
  manual: 'Manual Detection',
  batch: 'CSV Batch',
  simulation: 'Simulation'
}

export default function History() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [offset, setOffset] = useState(0)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    api.get('/history', {
      params: { limit: 50, offset }
    })
      .then(res => {
        if (active) setData(res.data)
      })
      .catch(() => {
        if (active) setError('Unable to load history')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [offset, refresh])

  return (
    <div>
      <div className="history-heading">
        <div>
          <h1>Prediction History</h1>
          <p>Review your previous network detections.</p>
        </div>

        <button className="history-refresh"
          onClick={() => {
            setOffset(0)
            setRefresh(n => n + 1)
          }}>
          <RefreshCw size={18}/> Refresh
        </button>
      </div>

      <div className="history-stats">
        {[
          ['Total Predictions', data?.total, HistoryIcon, '#007aff'],
          ['Threats Detected', data?.threats, ShieldAlert, '#ff3b30'],
          ['Normal Traffic', data?.normal, ShieldCheck, '#248a3d']
        ].map(([name, value, Icon, color]) => (
          <article className="card" key={name}>
            <div className="card-icon" style={{color}}>
              <Icon size={23}/>
            </div>
            <p>{name}</p>
            <h2>{value?.toLocaleString() ?? '—'}</h2>
          </article>
        ))}
      </div>

      <section className="card">
        <h3>Detection Activity</h3>
        <p>Saved predictions associated with your account</p>

        {error && <p role="alert">{error}</p>}

        {loading ? <p>Loading history...</p> : (
          <>
            <div className="batch-table-wrap">
              <table className="batch-table">
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Source</th>
                    <th>Model</th>
                    <th>Prediction</th>
                    <th>Confidence</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {data?.records.map(r => (
                    <tr key={r.id}>
                      <td>
                        {new Date(r.created_at).toLocaleString()}
                      </td>
                      <td>{sources[r.source] || r.source}</td>
                      <td>{models[r.model] || r.model}</td>
                      <td><strong>{r.prediction}</strong></td>
                      <td>{r.confidence}%</td>
                      <td>
                        <span className={
                          r.is_threat
                            ? 'history-badge threat'
                            : 'history-badge normal'
                        }>
                          {r.is_threat ? 'Threat' : 'Normal'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!error && data?.total === 0 && (
              <div className="history-empty">
                <HistoryIcon size={45}/>
                <h3>No predictions yet</h3>
                <p>Perform a new detection to see it here.</p>
              </div>
            )}

            {!!data?.total && (
              <div className="history-pagination">
                <button disabled={offset === 0}
                  onClick={() => setOffset(n => Math.max(0, n-50))}>
                  Previous
                </button>

                <span>
                  {offset + 1}–
                  {Math.min(offset + 50, data.total)}
                  {' '}of {data.total.toLocaleString()}
                </span>

                <button disabled={offset + 50 >= data.total}
                  onClick={() => setOffset(n => n + 50)}>
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
