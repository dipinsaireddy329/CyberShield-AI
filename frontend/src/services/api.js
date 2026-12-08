import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 60000
})

export const getHealth = () => api.get('/health')
export const getMetrics = () => api.get('/metrics')
export const getFeatures = () => api.get('/features')

export const predictThreat = (model, features) =>
  api.post('/predict', { model, features })

export default api

export const getSample = (label = 'Random') =>
  api.get('/sample', { params: { label } })
