import { useState } from 'react'
import { UploadCloud, Download, FileSpreadsheet } from 'lucide-react'
import api from '../services/api'
import './Detection.css'
import './Batch.css'

const models = {
  stack: 'Hybrid Stacking',
  rf: 'Random Forest',
  gb: 'Gradient Boosting',
  xgb: 'XGBoost',
  ada: 'AdaBoost'
}

export default function Batch() {
  const [file, setFile] = useState(null)
  const [model, setModel] = useState('stack')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function analyze(e) {
    e.preventDefault()
    if (!file || loading) return

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const form = new FormData()
      form.append('file', file)

      const { data } = await api.post('/batch', form, {
        params: { model },
        timeout: 300000
      })

      setResult(data)

    } catch (err) {
      const detail = err.response?.data?.detail
      setError(typeof detail === 'string'
        ? detail
        : 'Batch detection failed. Check the CSV file.')
    } finally {
      setLoading(false)
    }
  }

  function download() {
    const rows = [
      'Row,Prediction,Confidence,Actual Label,Status',
      ...result.results.map(r => [
        r.row,
        r.prediction,
        r.confidence,
        r.actual_label ?? '',
        r.is_threat ? 'Threat' : 'Normal'
      ].join(','))
    ]

    const blob = new Blob(
      [rows.join('\n')],
      { type: 'text/csv;charset=utf-8' }
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'CyberShield_Predictions.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div>
      <div className="detection-heading">
        <h1>Batch Detection</h1>
        <p>Analyze multiple network traffic records at once.</p>
      </div>

      <form className="card detection-form" onSubmit={analyze}>
        <h3>Upload Network Traffic</h3>

        <label>Detection model</label>
        <select value={model} disabled={loading}
          onChange={e => setModel(e.target.value)}>
          {Object.entries(models).map(([id, name]) =>
            <option key={id} value={id}>{name}</option>
          )}
        </select>

        <label className="upload-zone">
          <UploadCloud size={48} color="#007aff"/>
          <strong>{file ? file.name : 'Choose a CSV file'}</strong>
          <span>Maximum 10 MB · 50,000 records</span>
          <input type="file" accept=".csv,text/csv"
            disabled={loading}
            onChange={e => {
              setFile(e.target.files[0] || null)
              setResult(null)
              setError('')
            }} required/>
        </label>

        {error && <p role="alert" className="detect-error">{error}</p>}

        <button className="detect-button"
          disabled={!file || loading}>
          <FileSpreadsheet size={19}/>
          {loading ? 'Analyzing records...' : 'Start Batch Detection'}
        </button>
      </form>

      {result && (
        <>
          <div className="batch-summary">
            {[
              ['Records Analyzed', result.total, '#007aff'],
              ['Normal Traffic', result.normal, '#248a3d'],
              ['Threats Detected', result.threats, '#ff3b30']
            ].map(([label, value, color]) => (
              <article className="card" key={label}>
                <p>{label}</p>
                <h2 style={{color}}>{value.toLocaleString()}</h2>
              </article>
            ))}
          </div>

          <section className="card">
            <h3>Classification Summary</h3>

            {result.accuracy !== null && (
              <p>Accuracy on uploaded file: {result.accuracy}%</p>
            )}

            {Object.entries(result.distribution).map(([name, count]) => (
              <div className="metric" key={name}>
                <div className="metric-label">
                  <span>{name}</span>
                  <strong>{count.toLocaleString()}</strong>
                </div>
                <div className="track">
                  <div style={{
                    width: `${count / result.total * 100}%`,
                    background: name === 'Normal'
                      ? '#34c759' : '#007aff'
                  }}/>
                </div>
              </div>
            ))}
          </section>

          <section className="card result-card">
            <div className="batch-toolbar">
              <div>
                <h3>Prediction Results</h3>
                <p>Showing first 100 records</p>
              </div>

              <button className="detect-button" onClick={download}>
                <Download size={18}/> Download CSV
              </button>
            </div>

            <div className="batch-table-wrap">
              <table className="batch-table">
                <thead>
                  <tr>
                    <th>Record</th>
                    <th>Prediction</th>
                    <th>Confidence</th>
                    <th>Actual</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results.slice(0, 100).map(r => (
                    <tr key={r.row}>
                      <td>{r.row}</td>
                      <td>{r.prediction}</td>
                      <td>{r.confidence}%</td>
                      <td>{r.actual_label ?? '—'}</td>
                      <td style={{
                        color: r.is_threat ? '#ff3b30' : '#248a3d'
                      }}>
                        {r.is_threat ? 'Threat' : 'Normal'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
