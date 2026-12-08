import { useEffect, useRef, useState } from 'react'
import { Globe, Play, Pause, RefreshCw } from 'lucide-react'
import api from '../services/api'
import './ThreatGlobe.css'

const cities = [
  ['New York', 40.71, -74.00],
  ['London', 51.50, -0.12],
  ['Mumbai', 19.07, 72.87],
  ['Singapore', 1.35, 103.81],
  ['Tokyo', 35.67, 139.65],
  ['Sydney', -33.86, 151.20],
  ['Dubai', 25.20, 55.27],
  ['Frankfurt', 50.11, 8.68],
  ['Toronto', 43.65, -79.38],
  ['São Paulo', -23.55, -46.63],
  ['Cape Town', -33.92, 18.42],
  ['San Francisco', 37.77, -122.42]
]

const colors = {
  Blackhole: '#ff3b30',
  Diversion: '#ff9500',
  Overflow: '#af52de',
  PortScan: '#007aff',
  'TCP-SYN': '#ff2d55'
}

const radians = Math.PI / 180

function project(lat, lon, rotation) {
  const a = lat * radians
  const b = lon * radians + rotation

  const x = Math.cos(a) * Math.sin(b)
  const y = Math.sin(a)
  const z = Math.cos(a) * Math.cos(b)

  const tilt = 0.16

  return {
    x,
    y: y * Math.cos(tilt) - z * Math.sin(tilt),
    z: y * Math.sin(tilt) + z * Math.cos(tilt)
  }
}

export default function ThreatGlobe() {
  const canvas = useRef(null)
  const rotation = useRef(-0.9)
  const dragging = useRef(false)
  const previousX = useRef(0)

  const [automatic, setAutomatic] = useState(true)
  const [events, setEvents] = useState([])
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    setError('')

    api.get('/history', {
      params: { limit: 50 },
      signal: controller.signal
    })
      .then(res => {
        setEvents(
          res.data.records
            .filter(r => r.is_threat)
            .slice(0, 8)
        )
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Unable to load recent threats')
      })

    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    const element = canvas.current
    const ctx = element.getContext('2d')

    let frame
    let previous = 0

    function render(time) {
      const dt = Math.min(time - previous, 50)
      previous = time

      if (automatic && !dragging.current)
        rotation.current += dt * 0.00016

      const width = element.clientWidth
      const height = element.clientHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)

      if (
        element.width !== Math.round(width * dpr) ||
        element.height !== Math.round(height * dpr)
      ) {
        element.width = Math.round(width * dpr)
        element.height = Math.round(height * dpr)
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const cx = width / 2
      const cy = height / 2
      const radius = Math.min(width, height) * 0.41

      function point(lat, lon, altitude = 1) {
        const p = project(lat, lon, rotation.current)

        return {
          x: cx + p.x * radius * altitude,
          y: cy - p.y * radius * altitude,
          visible: p.z >= 0
        }
      }

      const gradient = ctx.createRadialGradient(
        cx - radius * 0.3,
        cy - radius * 0.4,
        5,
        cx,
        cy,
        radius
      )

      gradient.addColorStop(0, '#ffffff')
      gradient.addColorStop(0.6, '#dcecff')
      gradient.addColorStop(1, '#99c5f7')

      ctx.beginPath()
      ctx.arc(cx, cy, radius, 0, Math.PI * 2)
      ctx.fillStyle = gradient
      ctx.fill()

      ctx.strokeStyle = '#8cb8e8'
      ctx.lineWidth = 1.5
      ctx.stroke()

      function drawLine(points, color, thickness) {
        ctx.beginPath()

        let drawing = false

        for (const p of points) {
          if (p.visible) {
            if (drawing) ctx.lineTo(p.x, p.y)
            else ctx.moveTo(p.x, p.y)

            drawing = true
          } else {
            drawing = false
          }
        }

        ctx.strokeStyle = color
        ctx.lineWidth = thickness
        ctx.stroke()
      }

      // Latitude and longitude grid
      for (let lat = -75; lat <= 75; lat += 15) {
        const points = []

        for (let lon = -180; lon <= 180; lon += 3)
          points.push(point(lat, lon))

        drawLine(points, '#91b5de70', 0.8)
      }

      for (let lon = -180; lon < 180; lon += 15) {
        const points = []

        for (let lat = -90; lat <= 90; lat += 3)
          points.push(point(lat, lon))

        drawLine(points, '#91b5de70', 0.8)
      }

      // Illustrative routes associated with saved predictions
      events.forEach((event, index) => {
        const from = cities[event.id % cities.length]

        const to = cities[
          (event.id + 5 + index % 3) % cities.length
        ]

        const color = colors[event.prediction] || '#007aff'

        let delta = to[2] - from[2]

        if (delta > 180) delta -= 360
        if (delta < -180) delta += 360

        function route(t) {
          return point(
            from[1] + (to[1] - from[1]) * t,
            from[2] + delta * t,
            1 + Math.sin(t * Math.PI) * 0.23
          )
        }

        const points = []

        for (let i = 0; i <= 60; i++)
          points.push(route(i / 60))

        drawLine(points, color + 'b0', 2)

        const pulse = route(
          (time / 2400 + index * 0.17) % 1
        )

        if (pulse.visible) {
          ctx.beginPath()
          ctx.arc(pulse.x, pulse.y, 4, 0, Math.PI * 2)
          ctx.fillStyle = color
          ctx.fill()
        }
      })

      // City markers
      cities.forEach(([name, lat, lon]) => {
        const p = point(lat, lon)

        if (!p.visible) return

        ctx.beginPath()
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
        ctx.fillStyle = '#1764ae'
        ctx.fill()

        ctx.fillStyle = '#254d75'
        ctx.font = '11px sans-serif'
        ctx.fillText(name, p.x + 7, p.y - 6)
      })

      frame = requestAnimationFrame(render)
    }

    frame = requestAnimationFrame(render)

    return () => cancelAnimationFrame(frame)

  }, [automatic, events])

  return (
    <section className="card threat-globe">

      <div className="globe-heading">
        <div>
          <div className="globe-title">
            <Globe size={25} color="#007aff"/>
            <h3>Global Threat Intelligence</h3>
          </div>
          <p>Illustrative global network visualization</p>
        </div>

        <div className="globe-controls">
          <button onClick={() => setAutomatic(v => !v)}>
            {automatic ? <Pause size={16}/> : <Play size={16}/>}
            {automatic ? 'Pause' : 'Rotate'}
          </button>

          <button onClick={() => setRefresh(n => n + 1)}>
            <RefreshCw size={16}/> Refresh
          </button>
        </div>
      </div>

      <div className="globe-layout">

        <div className="globe-stage">
          <canvas
            ref={canvas}
            aria-label="Rotating illustrative network globe"
            onPointerDown={e => {
              dragging.current = true
              previousX.current = e.clientX
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerMove={e => {
              if (!dragging.current) return

              rotation.current +=
                (e.clientX - previousX.current) * 0.008

              previousX.current = e.clientX
            }}
            onPointerUp={() => dragging.current = false}
            onPointerCancel={() => dragging.current = false}
            onLostPointerCapture={() => dragging.current = false}
          />

          <p>Drag to rotate the globe</p>
        </div>

        <div className="globe-feed">
          <h3>Recent Detected Threats</h3>

          {error && <p>{error}</p>}

          {!events.length && !error && (
            <p>Run a threat detection to display activity.</p>
          )}

          {events.map(event => (
            <div className="globe-event" key={event.id}>
              <span className="globe-dot" style={{
                background: colors[event.prediction] || '#007aff'
              }}/>

              <div>
                <strong>{event.prediction}</strong>
                <small>
                  {new Date(event.created_at).toLocaleTimeString()}
                </small>
              </div>

              <b>{event.confidence}%</b>
            </div>
          ))}
        </div>
      </div>

      <div className="globe-legend">
        {Object.entries(colors).map(([name, color]) => (
          <span key={name}>
            <i style={{background: color}}/>{name}
          </span>
        ))}
      </div>

      <p className="globe-disclaimer">
        Attack predictions are sourced from your saved detection
        history. City locations and connection routes are simulated
        and do not represent verified attack origins.
      </p>

    </section>
  )
}
