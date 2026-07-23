import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Store, ShoppingCart, MapPin } from 'lucide-react'
import api from '../../lib/api'
import { useCart } from '../../store/cartStore'

export default function ShopDetailPage() {
  const { id } = useParams()
  const [shop, setShop] = useState<any>(null)
  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const { addItem } = useCart()

  useEffect(() => {
    const fetchData = async () => {
      try {
        const shopRes = await api.get(`/shops/${id}/`)
        setShop(shopRes.data)
        const prodRes = await api.get(`/products/?shop=${id}`)
        setProducts(prodRes.data.results || prodRes.data)
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [id])

  if (loading) return <div className="min-h-screen flex items-center justify-center">جاري التحميل...</div>
  if (!shop) return <div className="min-h-screen flex items-center justify-center">المتجر غير موجود</div>

  return (
    <>
      {/* Header */}
      <div className="bg-white border-b border-gray-100 py-10">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="w-24 h-24 md:w-32 md:h-32 bg-primary/10 rounded-3xl flex items-center justify-center text-primary shadow-inner">
              <Store size={48} />
            </div>
            <div className="text-center md:text-right flex-1">
              <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-2">{shop.public_name || shop.name}</h1>
              <p className="text-gray-500 max-w-2xl mb-4">{shop.description}</p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-sm text-gray-400">
                <span className="flex items-center gap-1"><MapPin size={16} /> الجزائر</span>
                <span className="flex items-center gap-1 font-bold text-green-600 bg-green-50 px-3 py-1 rounded-full">بائع موثوق</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Products */}
      <div className="bg-gray-50 py-12 min-h-screen">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-gray-900">منتجات المتجر</h2>
            <div className="text-sm text-gray-500">{products.length} منتج</div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {products.map((product: any) => (
              <div key={product.id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition border border-gray-100 flex flex-col">
                <Link to={`/products/${product.id}`} className="aspect-square bg-gray-100 block">
                  <img src={product.image || 'https://via.placeholder.com/300'} alt={product.name} className="w-full h-full object-cover" />
                </Link>
                <div className="p-4 flex flex-col flex-1">
                  <Link to={`/products/${product.id}`}>
                    <h3 className="font-bold text-gray-800 line-clamp-2 text-sm mb-2">{product.name}</h3>
                  </Link>
                  <div className="mt-auto flex items-center justify-between">
                    <span className="text-primary font-extrabold">{Number(product.default_price_value).toLocaleString()} دج</span>
                    <button 
                      onClick={() => addItem({ id: product.id, name: product.name, price: product.default_price_value, quantity: 1, vendor_name: shop.name, supplier_id: shop.id })}
                      className="p-2 bg-primary/5 text-primary hover:bg-primary hover:text-white rounded-full transition">
                      <ShoppingCart size={18} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
