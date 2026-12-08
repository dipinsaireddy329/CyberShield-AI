import { useEffect, useState } from 'react'
import {
  Users, ShieldAlert, ShieldCheck,
  Activity, Shield, RefreshCw
} from 'lucide-react'

import api from '../services/api'
import './Batch.css'
import './Admin.css'

export default function Admin() {

  const [data, setData] = useState(null)
  const [accounts, setAccounts] = useState(null)
  const [offset, setOffset] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {

    const controller = new AbortController()

    setError('')

    Promise.all([
      api.get('/admin/overview', {
        signal: controller.signal
      }),
      api.get('/admin/users', {
        params: { limit: 50, offset },
        signal: controller.signal
      })
    ])
      .then(([overview, users]) => {
        setData(overview.data)
        setAccounts(users.data)
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(err.response?.status === 403
            ? 'Administrator access required.'
            : 'Unable to load administrator dashboard.')
          setData(null)
          setAccounts(null)
        }
      })

    return () => controller.abort()

  }, [offset, refresh])

  if (error) return <p role="alert">{error}</p>
  if (!data || !accounts) return <p>Loading dashboard...</p>

  return (
    <div className="admin-page">

      <div className="admin-heading">
        <div>
          <h1>Administration</h1>
          <p>CyberShield AI system management</p>
        </div>

        <button className="admin-refresh"
          onClick={() => setRefresh(n => n + 1)}>
          <RefreshCw size={18}/> Refresh
        </button>
      </div>

      <section className="admin-banner">
        <Shield size={48}/>
        <div>
          <h2>Administrator Control Center</h2>
          <p>Authorized access to system-wide analytics.</p>
        </div>
      </section>

      <div className="admin-stats">

        {[
          ['Registered Users', data.users, Users, '#007aff'],
          ['Administrators', data.admins, Shield, '#5856d6'],
          ['Total Predictions', data.predictions, Activity, '#007aff'],
          ['Threats Detected', data.threats, ShieldAlert, '#ff3b30'],
          ['Normal Traffic', data.normal, ShieldCheck, '#248a3d']
        ].map(([name, value, Icon, color]) => (
          <article className="card" key={name}>
            <Icon size={25} color={color}/>
            <p>{name}</p>
            <h2>{value.toLocaleString()}</h2>
          </article>
        ))}

      </div>

      <section className="card admin-panel">
        <h3>System-wide Threat Distribution</h3>

        {data.distribution.map(item => (
          <div className="metric" key={item.prediction}>
            <div className="metric-label">
              <span>{item.prediction}</span>
              <strong>{item.count.toLocaleString()}</strong>
            </div>
            <div className="track">
              <div style={{
                width: `${item.count / Math.max(1, data.predictions) * 100}%`,
                background: item.prediction === 'Normal'
                  ? '#34c759' : '#007aff'
              }}/>
            </div>
          </div>
        ))}

        {!data.distribution.length && (
          <p>No predictions recorded yet.</p>
        )}
      </section>

      <section className="card admin-panel">

        <h3>Registered Users</h3>
        <p>{accounts.total} accounts in the system</p>

        <div className="batch-table-wrap">
          <table className="batch-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Registered</th>
              </tr>
            </thead>

            <tbody>
              {accounts.users.map(user => (
                <tr key={user.id}>
                  <td>{user.id}</td>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>
                    <span className={
                      user.role === 'admin'
                        ? 'admin-role privileged'
                        : 'admin-role'
                    }>
                      {user.role}
                    </span>
                  </td>
                  <td>{user.created_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="admin-pagination">
          <button disabled={offset === 0}
            onClick={() => setOffset(n => Math.max(0, n-50))}>
            Previous
          </button>

          <button disabled={offset + 50 >= accounts.total}
            onClick={() => setOffset(n => n+50)}>
            Next
          </button>
        </div>

      </section>

      <section className="card admin-panel">
        <h3>Recent System Activity</h3>

        <div className="batch-table-wrap">
          <table className="batch-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Source</th>
                <th>Model</th>
                <th>Prediction</th>
                <th>Confidence</th>
                <th>Time</th>
              </tr>
            </thead>

            <tbody>
              {data.recent.map(record => (
                <tr key={record.id}>
                  <td>{record.name}</td>
                  <td>{record.source}</td>
                  <td>{record.model}</td>
                  <td style={{
                    color: record.is_threat
                      ? '#d93025' : '#248a3d'
                  }}>
                    {record.prediction}
                  </td>
                  <td>{record.confidence}%</td>
                  <td>
                    {new Date(record.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

    </div>
  )
}
