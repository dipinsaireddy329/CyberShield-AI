import ThreatGlobe from './ThreatGlobe'
import PredictionHistory from './History'
import Analytics from './Analytics'
import Simulation from './Simulation'
import Batch from './Batch'
import Detection from './Detection'
import { useEffect, useState } from 'react'
import { ShieldCheck, LayoutDashboard, Database, Activity, Target, BarChart3, Scan, Upload, History } from 'lucide-react'
import { getMetrics } from '../services/api'
import '../App.css'

const names = {
  rf: 'Random Forest',
  gb: 'Gradient Boosting',
  ada: 'AdaBoost',
  xgb: 'XGBoost',
  stack: 'Hybrid Stacking'
}

export default function App() {
  const [metrics, setMetrics] = useState(null)
  const [page, setPage] = useState('Dashboard')
  const [error, setError] = useState('')

  useEffect(() => {
    getMetrics()
      .then(res => setMetrics(res.data))
      .catch(() => setError('Backend connection failed'))
  }, [])

  const cards = [
    ['Total Records', metrics?.rows?.toLocaleString(), Database],
    ['Attack Records', metrics ? (metrics.rows - metrics.class_counts.Normal).toLocaleString() : null, ShieldCheck],
    ['Normal Traffic', metrics?.class_counts?.Normal?.toLocaleString(), Activity],
    ['Model Accuracy', metrics ? (metrics.models.stack.accuracy * 100).toFixed(2) + '%' : null, Target]
  ]

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <ShieldCheck size={32} color="#007aff" />
          <div>
            <strong>CyberShield AI</strong>
            <small>Intelligent Network Security</small>
          </div>
        </div>

        <p className="section-label">WORKSPACE</p>
        <div className={`nav ${page === 'Dashboard' ? 'active' : ''}`}
          onClick={() => setPage('Dashboard')}
          style={{cursor: 'pointer'}}>
          <LayoutDashboard size={19}/> Dashboard
        </div>

        {[
          [Scan, 'Threat Detection'],
          [Upload, 'Batch Detection'],
          [Activity, 'Traffic Simulation'],
          [BarChart3, 'Model Analytics'],
          [History, 'Prediction History']
        ].map(([Icon, name]) => (
          <div
          className={`nav ${page === name ? 'active' : 'pending'}`}
          key={name}
          style={{cursor: ['Threat Detection', 'Batch Detection', 'Traffic Simulation', 'Model Analytics', 'Prediction History'].includes(name) ? 'pointer' : 'default'}}
          onClick={() => {
            if (['Threat Detection', 'Batch Detection', 'Traffic Simulation', 'Model Analytics', 'Prediction History'].includes(name)) setPage(name)
          }}>
            <Icon size={19}/> {name}
            {!['Threat Detection', 'Batch Detection', 'Traffic Simulation', 'Model Analytics', 'Prediction History'].includes(name) && <small>Soon</small>}
          </div>
        ))}

        <div className="sidebar-footer">
          CyberShield AI · Version 1.0
        </div>
      </aside>

      <main>
        {page === 'Threat Detection' ? <Detection/> : page === 'Batch Detection' ? <Batch/> : page === 'Traffic Simulation' ? <Simulation/> : page === 'Model Analytics' ? <Analytics/> : page === 'Prediction History' ? <PredictionHistory/> : (<>
        <header>
          <div>
            <p className="eyebrow">SECURITY WORKSPACE</p>
            <h1>Dashboard</h1>
            <p>AI-powered network threat detection and analytics.</p>
          </div>
          <span className="status">
            {metrics ? '● Backend connected' : error || 'Connecting...'}
          </span>
        </header>

        <div className="stats">
          {cards.map(([label, value, Icon]) => (
            <article className="card" key={label}>
              <div className="card-icon"><Icon size={23}/></div>
              <p>{label}</p>
              <h2>{value ?? '—'}</h2>
            </article>
          ))}
        </div>

        <div className="banner">
          <ShieldCheck size={48}/>
          <div>
            <h2>Intelligent Threat Detection</h2>
            <p>Five machine learning models. Six traffic categories. One security platform.</p>
          </div>
        </div>

        <div className="panels">
          <section className="card">
            <h3>Threat Distribution</h3>
            <p>UNR-IDD dataset composition</p>

            {Object.entries(metrics?.class_counts || {}).map(([name, count]) => (
              <div className="metric" key={name}>
                <div className="metric-label">
                  <span>{name}</span>
                  <strong>{count.toLocaleString()}</strong>
                </div>
                <div className="track">
                  <div style={{
                    width: `${count / metrics.rows * 100}%`,
                    background: name === 'Normal' ? '#34c759' : '#007aff'
                  }}/>
                </div>
              </div>
            ))}
          </section>

          <section className="card">
            <h3>Model Performance</h3>
            <p>Held-out test accuracy</p>

            {Object.entries(metrics?.models || {})
              .sort((a,b) => b[1].accuracy - a[1].accuracy)
              .map(([name, result]) => (
                <div className="metric" key={name}>
                  <div className="metric-label">
                    <span>{names[name]}</span>
                    <strong>{(result.accuracy * 100).toFixed(2)}%</strong>
                  </div>
                  <div className="track">
                    <div style={{
                      width: `${result.accuracy * 100}%`,
                      background: name === 'stack' ? '#5856d6' : '#007aff'
                    }}/>
                  </div>
                </div>
              ))}
          </section>
        </div>
        <footer>CyberShield AI — Cyber Threat Detection Using Machine Learning</footer>
      </>)}
      {page === 'Dashboard' && <ThreatGlobe/>}
      </main>
    </div>
  )
}
