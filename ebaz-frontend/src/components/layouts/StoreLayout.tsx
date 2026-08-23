import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import AdSlider from './AdSlider'
import Footer from './Footer'

export default function StoreLayout() {
  return (
    <div className="min-h-screen flex flex-col" dir="rtl">
      <Navbar />
      <AdSlider />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
