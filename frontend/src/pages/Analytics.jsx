import { useEffect, useState } from 'react'
import { BarChart3, Target, Award, BrainCircuit } from 'lucide-react'
import { getMetrics } from '../services/api'
import './Analytics.css'

const names = {
  rf: 'Random Forest',
  gb: 'Gradient Boosting',
  ada: 'AdaBoost',
  xgb: 'XGBoost',
  stack: 'Hybrid Stacking'
}

const pct = value => (value * 100).toFixed(2) + '%'

export default function Analytics() {
  const [metrics, setMetrics] = useState(null)
  const [selected, setSelected] = useState('stack')
  const [error, setError] = useState('')

  useEffect(() => {
    getMetrics()
      .then(res => setMetrics(res.data))
      .catch(() => setError('Unable to load model metrics'))
  }, [])

  if (error) return <p role="alert">{error}</p>
  if (!metrics) return <p>Loading model analytics...</p>

  const models = Object.entries(metrics.models)
    .sort((a, b) => b[1].accuracy - a[1].accuracy)

  const current = metrics.models[selected]
  const matrix = current.confusion_matrix
  const classes = metrics.classes
  const maximum = Math.max(1, ...matrix.flat())

  return (
    <div className="analytics-page">
      <div className="detection-heading">
        <h1>Model Analytics</h1>
        <p>Evaluate and compare machine learning performance.</p>
      </div>

      <div className="stats">
        {[
          ['Best Accuracy', pct(models[0][1].accuracy), Award],
          ['Trained Models', models.length, BrainCircuit],
          ['Test Records', metrics.test_rows.toLocaleString(), Target],
          ['Traffic Classes', classes.length, BarChart3]
        ].map(([label, value, Icon]) => (
          <article className="card" key={label}>
            <div className="card-icon"><Icon size={23}/></div>
            <p>{label}</p>
            <h2>{value}</h2>
          </article>
        ))}
      </div>

      <section className="card analytics-panel">
        <h3>Model Accuracy Comparison</h3>
        <p>Performance on the same held-out test dataset</p>

        {models.map(([id, data]) => (
          <div className="metric" key={id}>
            <div className="metric-label">
              <span>{names[id]}</span>
              <strong>{pct(data.accuracy)}</strong>
            </div>
            <div className="track">
              <div style={{
                width: pct(data.accuracy),
                background: id === 'stack'
                  ? '#5856d6' : '#007aff'
              }}/>
            </div>
          </div>
        ))}
      </section>

      <section className="card analytics-panel">
        <h3>Detailed Performance Metrics</h3>
        <p>Macro-averaged precision, recall and F1-score</p>

        <div className="batch-table-wrap">
          <table className="batch-table">
            <thead>
              <tr>
                <th>Algorithm</th>
                <th>Accuracy</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1-score</th>
                <th>Balanced Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {models.map(([id, data]) => (
                <tr key={id}>
                  <td>{names[id]}</td>
                  <td>{pct(data.accuracy)}</td>
                  <td>{pct(data.report['macro avg'].precision)}</td>
                  <td>{pct(data.report['macro avg'].recall)}</td>
                  <td>{pct(data.report['macro avg']['f1-score'])}</td>
                  <td>{pct(data.balanced_accuracy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card analytics-panel">
        <div className="analytics-toolbar">
          <div>
            <h3>Confusion Matrix</h3>
            <p>Actual classes versus predicted classes</p>
          </div>

          <select value={selected}
            aria-label="Select model"
            onChange={e => setSelected(e.target.value)}>
            {models.map(([id]) => (
              <option key={id} value={id}>{names[id]}</option>
            ))}
          </select>
        </div>

        <div className="matrix-wrap">
          <table className="matrix-table">
            <thead>
              <tr>
                <th>Actual / Predicted</th>
                {classes.map(c => <th key={c}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row, i) => (
                <tr key={classes[i]}>
                  <th>{classes[i]}</th>
                  {row.map((value, j) => (
                    <td key={j}
                      title={`${classes[i]} → ${classes[j]}: ${value}`}
                      style={{
                        background: i === j
                          ? `rgba(0,122,255,${0.12 + 0.88 * value / maximum})`
                          : value > 0 ? '#ffe8e6' : '#f5f5f7',
                        color: i === j && value / maximum > 0.55
                          ? '#fff' : '#1d1d1f'
                      }}>
                      {value.toLocaleString()}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="matrix-note">
          Blue diagonal cells represent correct classifications.
          Red cells represent incorrect classifications.
        </p>
      </section>

      <section className="card analytics-panel">
        <h3>Class-wise Evaluation — {names[selected]}</h3>

        <div className="batch-table-wrap">
          <table className="batch-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1-score</th>
                <th>Test Records</th>
              </tr>
            </thead>
            <tbody>
              {classes.map(c => (
                <tr key={c}>
                  <td>{c}</td>
                  <td>{pct(current.report[c].precision)}</td>
                  <td>{pct(current.report[c].recall)}</td>
                  <td>{pct(current.report[c]['f1-score'])}</td>
                  <td>{current.report[c].support.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="matrix-note">
        Evaluation: {metrics.evaluation}.
        Results do not establish performance on independent networks.
      </p>
    </div>
  )
}
