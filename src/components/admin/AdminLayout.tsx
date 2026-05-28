import { Outlet } from 'react-router-dom'
import { useState } from 'react'
import { Menu } from 'lucide-react'
import AdminSidebar from './AdminSidebar'

export default function AdminLayout() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#F0FDF4]">
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      <div
        className={`
          fixed inset-y-0 left-0 z-50
          transform ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 transition-transform duration-200 ease-in-out
        `}
      >
        <AdminSidebar onCloseMobile={() => setIsMobileSidebarOpen(false)} />
      </div>

      {!isMobileSidebarOpen && (
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="lg:hidden fixed top-4 left-4 z-30 p-2.5 bg-white border border-[#DCFCE7] text-[#414749] rounded-[12px] shadow-sm hover:bg-[#F0FDF4] transition-colors"
          aria-label="Abrir menu"
        >
          <Menu className="w-5 h-5" strokeWidth={1.75} />
        </button>
      )}

      <div className="lg:ml-[260px] flex flex-col min-h-screen">
        {/* Faixa de identificação ADMIN */}
        <div className="bg-[#1F2937] text-white px-6 py-2.5 flex items-center justify-between border-b border-black/20">
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] font-bold text-[#22C55E]">
            ⚠ Área Administrativa
          </span>
          <span className="text-[11px] font-mono text-[#9CA8AB]">
            Med Briefing
          </span>
        </div>

        <main className="flex-1 px-4 pt-20 pb-5 sm:px-6 sm:pt-6 sm:pb-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
