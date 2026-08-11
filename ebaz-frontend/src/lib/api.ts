import axios from 'axios'

// في الإنتاج (Railway) نستخدم نفس الدومين لأن Django يخدم الواجهة
// في التطوير المحلي نستخدم localhost:8000
const isLocalDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
const baseURL = isLocalDev ? 'http://localhost:8000/api' : '/api'

const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
})

// أضف JWT Token تلقائياً لكل طلب
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// تجديد Token عند انتهاء الصلاحية
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const refresh = localStorage.getItem('refresh_token')
      if (refresh) {
        try {
          const refreshURL = isLocalDev
            ? 'http://localhost:8000/api/auth/refresh/'
            : '/api/auth/refresh/'
          const { data } = await axios.post(refreshURL, { refresh })
          localStorage.setItem('access_token', data.access)
          original.headers.Authorization = `Bearer ${data.access}`
          return api(original)
        } catch {
          localStorage.clear()
          window.location.href = '/vendor/login'
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api