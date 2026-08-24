import axios from 'axios'

// نستخدم /api دائماً — في التطوير يمر عبر vite proxy → Django
// في الإنتاج Django يخدم الـ frontend مباشرة
const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
})

// أضف JWT Token تلقائياً لكل طلب
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  // عند رفع الملفات: احذف content-type ليضبطه المتصفح تلقائياً مع boundary
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type']
  }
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
          const { data } = await axios.post('/api/auth/refresh/', { refresh })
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