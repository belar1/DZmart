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

let refreshPromise: Promise<string> | null = null

function clearLocalSession() {
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  localStorage.removeItem('dzmart-auth')
}

// تجديد واحد مشترك بين الطلبات المتزامنة — لأن الـ refresh token
// يُستبدل عند التجديد (rotation) ويُدرج القديم في blacklist.
function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise
  const refresh = localStorage.getItem('refresh_token')
  if (!refresh) return Promise.reject(new Error('No refresh token'))

  const request = axios.post('/api/auth/refresh/', { refresh })
    .then(({ data }) => {
      localStorage.setItem('access_token', data.access)
      if (data.refresh) localStorage.setItem('refresh_token', data.refresh)
      return data.access as string
    })
    .finally(() => {
      refreshPromise = null
    })
  refreshPromise = request
  return request
}

// تجديد Token عند انتهاء الصلاحية
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    const url: string = original?.url || ''
    const isAuthEndpoint = url.includes('/auth/login/')
      || url.includes('/auth/refresh/')
      || url.includes('/auth/logout/')

    if (error.response?.status === 401 && original && !original._retry && !isAuthEndpoint) {
      original._retry = true
      try {
        const access = await refreshAccessToken()
        original.headers.Authorization = `Bearer ${access}`
        return api(original)
      } catch {
        clearLocalSession()
        window.location.href = window.location.pathname.startsWith('/vendor')
          ? '/vendor/login'
          : '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
