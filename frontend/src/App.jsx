import Notifications from './pages/Notifications'
import { useEffect, useState } from 'react'
import { Shield, LayoutDashboard, LogOut } from 'lucide-react'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Admin from './pages/Admin'
import api from './services/api'

export default function App() {

  const [user, setUser] = useState(null)
  const [adminView, setAdminView] = useState(false)

  useEffect(() => {

    const id = api.interceptors.response.use(
      response => response,
      error => {

        if (error.response?.status === 401) {
          delete api.defaults.headers.common.Authorization
          setUser(null)
          setAdminView(false)
        }

        return Promise.reject(error)
      }
    )

    return () => api.interceptors.response.eject(id)

  }, [])

  function login(data) {

    api.defaults.headers.common.Authorization =
      `Bearer ${data.access_token}`

    setUser(data.user)
    setAdminView(false)
  }

  function logout() {

    delete api.defaults.headers.common.Authorization

    setUser(null)
    setAdminView(false)
  }

  if (!user) return <Login onLogin={login}/>

  const isAdmin = user.role === 'admin'

  const buttonStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    background: '#edf4ff',
    color: '#007aff',
    padding: '10px 15px',
    borderRadius: '10px',
    fontWeight: 600
  }

  return (
    <>
      <div style={{
        background: '#fff',
        padding: '12px 24px',
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '15px',
        borderBottom: '1px solid #eee',
        fontSize: '13px'
      }}>

        <span>
          Welcome, <strong>{user.name}</strong>
        </span>

        {isAdmin && (
          <button style={buttonStyle}
            onClick={() => setAdminView(v => !v)}>

            {adminView
              ? <LayoutDashboard size={17}/>
              : <Shield size={17}/>}

            {adminView ? 'Dashboard' : 'Admin Dashboard'}
          </button>
        )}

        <Notifications/>

        <button onClick={logout} style={buttonStyle}>
          <LogOut size={17}/> Sign out
        </button>

      </div>

      {isAdmin && adminView
        ? <Admin/>
        : <Dashboard/>}

    </>
  )
}
