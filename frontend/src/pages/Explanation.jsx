import { useState } from 'react'
import { BrainCircuit, Sparkles } from 'lucide-react'
import api from '../services/api'
import './Explanation.css'

export default function Explanation({ model, features }) {

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState(false)

  async function explain() {

    setLoading(true)
    setError('')
    setData(null)

    try {
      const response = await api.post('/explain', {
        model,
        features
      })

      setData(response.data)

    } catch {
      setError('Unable to generate explanation.')
    } finally {
      setLoading(false)
    }
  }

  const items = data?.contributions || []

  const maximum = Math.max(
    0.001,
    ...items.map(item => Math.abs(item.impact))
  )

  return (
    <section className="xai-panel">

      <div className="xai-heading">
        <BrainCircuit size={30} color="#5856d6"/>
        <div>
          <h3>Explainable AI</h3>
          <p>Understand the model's prediction sensitivity.</p>
        </div>
      </div>

      <button type="button"
        className="xai-button"
        disabled={loading}
        onClick={explain}>

        <Sparkles size={19}/>
        {loading ? 'Analyzing features...' : 'Explain Prediction'}

      </button>

      {error && <p role="alert">{error}</p>}

      {data && (
        <div className="xai-results">

          <div className="xai-summary">
            <span>Explained Prediction</span>
            <h2>{data.prediction}</h2>
            <strong>{data.confidence}% confidence</strong>
          </div>

          <h3>Most Influential Features</h3>

          {(expanded ? items : items.slice(0, 5)).map(item => (
            <div className="xai-feature" key={item.feature}>

              <div className="xai-feature-label">
                <strong>{item.feature}</strong>

                <b style={{
                  color: item.impact >= 0
                    ? '#007aff' : '#ff9500'
                }}>
                  {item.impact > 0 ? '+' : ''}
                  {item.impact.toFixed(2)} pp
                </b>
              </div>

              <div className="xai-track">
                <div style={{
                  width: `${Math.abs(item.impact) / maximum * 100}%`,
                  background: item.impact >= 0
                    ? '#007aff' : '#ff9500'
                }}/>
              </div>

              <small>
                Input: {String(item.value)} ·
                Reference: {typeof item.reference === 'number'
                  ? Number(item.reference.toPrecision(5))
                  : item.reference}
              </small>

            </div>
          ))}

          <button type="button"
            className="xai-expand"
            onClick={() => setExpanded(v => !v)}>
            {expanded ? 'Show Top 5 Features' : 'Show All 20 Features'}
          </button>

          <div className="xai-note">
            Blue: input increases the predicted class probability
            relative to its reference value.
            <br/>
            Orange: input decreases that probability.
            <br/>
            pp = percentage points.
            <br/>
            Reference values are training medians or modes.
            Contributions are not additive and do not prove causation.
          </div>

        </div>
      )}

    </section>
  )
}
