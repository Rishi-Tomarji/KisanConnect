import { Outlet } from 'react-router-dom'
import { Header } from '@/components/site-header'
import { Footer } from '@/components/site-footer'

export default function PublicLayout() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#0b120e] text-stone-900 dark:text-stone-100 flex flex-col transition-colors duration-150">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
