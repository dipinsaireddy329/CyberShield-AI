import Explanation from './Explanation'
import { useEffect, useState } from 'react'
import { Scan, ShieldAlert, ShieldCheck } from 'lucide-react'
import { getFeatures, predictThreat, getSample } from '../services/api'
import './Detection.css'

const models = {
  stack: 'Hybrid Stacking',
  rf: 'Random Forest',
  gb: 'Gradient Boosting',
  xgb: 'XGBoost',
  ada: 'AdaBoost'
}

export default function Detection() {
  const [features, setFeatures] = useState([])
  const [sampleClass, setSampleClass] = useState('Random')
  const [actualLabel, setActualLabel] = useState(null)
  const [sampleLoading, setSampleLoading] = useState(false)
  const [values, setValues] = useState({})
  const [model, setModel] = useState('stack')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    getFeatures()
      .then(res => setFeatures(res.data.features))
      .catch(() => setError('Unable to load input features'))
  }, [])

  async function loadSample() {
    setSampleLoading(true)
    setError('')
    setResult(null)
    setActualLabel(null)

    try {
      const { data } = await getSample(sampleClass)
      setValues(data.features)
      setActualLabel(data.actual_label)
    } catch {
      setError('Unable to load sample record')
    } finally {
      setSampleLoading(false)
    }
  }

  async function analyze(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setResult(null)

    try {
      const payload = Object.fromEntries(
        features.map(f => [
          f,
          f === 'Port Number'
            ? values[f]
            : Number(values[f])
        ])
      )

      const { data } = await predictThreat(model, payload)
      setResult({...data, explanationInput: {...payload}})

    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string'
        ? detail : 'Prediction failed. Check your inputs.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="detection-page">
      <div className="detection-heading">
        <h1>Threat Detection</h1>
        <p>Analyze network traffic using trained ML models.</p>
      </div>

      <form className="card detection-form" onSubmit={analyze}>
        <h3>Network Traffic Analysis</h3>

        <label>Detection model</label>
        <select value={model}
          onChange={e => setModel(e.target.value)}>
          {Object.entries(models).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>

        <div className="sample-panel">
          <div>
            <h3>Quick Demonstration</h3>
            <p>Load a real held-out network traffic record.</p>
          </div>

          <div className="sample-controls">
            <select value={sampleClass}
              onChange={e => setSampleClass(e.target.value)}>
              {['Random', 'Normal', 'Blackhole', 'Diversion',
                'Overflow', 'PortScan', 'TCP-SYN'].map(label => (
                <option key={label}>{label}</option>
              ))}
            </select>

            <button type="button"
              className="detect-button"
              disabled={sampleLoading || loading}
              onClick={loadSample}>
              {sampleLoading ? 'Loading...' : 'Load Sample'}
            </button>
          </div>
        </div>

        <div className="feature-grid">
          {features.map(feature => (
            <label key={feature}>
              {feature}
              <input
                required
                type={feature === 'Port Number' ? 'text' : 'number'}
                step={feature === 'Port Number' ? undefined : 'any'}
                placeholder={feature === 'Port Number'
                  ? 'Port#:3' : 'Enter value'}
                value={values[feature] ?? ''}
                onChange={e => { setActualLabel(null); setValues(old => ({
                  ...old,
                  [feature]: e.target.value
                })); }}
              />
            </label>
          ))}
        </div>

        {error && <p role="alert" className="detect-error">{error}</p>}

        <div className="detect-actions">
          <button className="detect-button"
            disabled={loading || features.length === 0}>
            <Scan size={19}/>
            {loading ? 'Analyzing...' : 'Analyze Network Traffic'}
          </button>

          <button type="button" className="reset-button"
            onClick={() => {
              setValues({})
              setActualLabel(null)
              setResult(null)
              setError('')
            }}>
            Reset
          </button>
        </div>
      </form>

      {result && (
        <section className="card result-card">
          <h3>Detection Result</h3>

          <div className="prediction-result">
            {result.is_threat
              ? <ShieldAlert size={48} color="#ff3b30"/>
              : <ShieldCheck size={48} color="#34c759"/>}

            <div>
              <h2>{result.prediction}</h2>
              <p>{result.is_threat
                ? 'Potential malicious activity'
                : 'Normal network traffic'}</p>
            </div>

            <strong>{result.confidence}%</strong>
          </div>

          {actualLabel && (
            <div className="sample-verification">
              <p>Actual category: <strong>{actualLabel}</strong></p>
              <p>Predicted category: <strong>{result.prediction}</strong></p>
              <strong style={{
                color: actualLabel === result.prediction
                  ? '#248a3d' : '#ff3b30'
              }}>
                {actualLabel === result.prediction
                  ? 'Correct classification'
                  : 'Incorrect classification'}
              </strong>
            </div>
          )}

          {result.explanationInput && (
            <Explanation
              key={JSON.stringify([result.model, result.explanationInput])}
              model={result.model}
              features={result.explanationInput}
            />
          )}

          <h3>Classification Probabilities</h3>

          {Object.entries(result.probabilities)
            .sort((a,b) => b[1] - a[1])
            .map(([name, probability]) => (
              <div className="metric" key={name}>
                <div className="metric-label">
                  <span>{name}</span>
                  <strong>{probability}%</strong>
                </div>
                <div className="track">
                  <div style={{
                    width: `${probability}%`,
                    background: name === 'Normal'
                      ? '#34c759' : '#007aff'
                  }}/>
                </div>
              </div>
            ))}

          <p className="confidence-note">
            Confidence represents model-estimated probability,
            not guaranteed prediction correctness.
          </p>
        </section>
      )}
    </div>
  )
}
