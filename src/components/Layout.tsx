import { Outlet } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Menu } from 'lucide-react'
import Sidebar from './Sidebar'
import { RecordingActiveBar } from './RecordingActiveBar'
import { ImpersonationBanner } from './ImpersonationBanner'

export default function Layout() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

  useEffect(() => {
    document.body.classList.add('app-glass-bg')
    return () => {
      document.body.classList.remove('app-glass-bg')
    }
  }, [])

  return (
    <div className="min-h-screen">
      {/* Barra global de gravação interrompida (detecção pós-reflash do PWA) */}
      <RecordingActiveBar />

      {/* Mobile Sidebar Backdrop */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar — fixed em todos os breakpoints, trava na viewport */}
      <div
        className={`
          fixed inset-y-0 left-0 z-50
          transform ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 transition-transform duration-200 ease-in-out
        `}
      >
        <Sidebar onCloseMobile={() => setIsMobileSidebarOpen(false)} />
      </div>

      {/* Botão hamburguer flutuante — mobile-only, aparece quando sidebar fechada */}
      {!isMobileSidebarOpen && (
        <button
          onClick={() => setIsMobileSidebarOpen(true)}
          className="lg:hidden fixed top-4 left-4 z-30 p-2.5 bg-white border border-[#DCFCE7] text-[#414749] rounded-[14px] shadow-sm hover:bg-[#F0FDF4] transition-colors"
          aria-label="Abrir menu"
        >
          <Menu className="w-5 h-5" strokeWidth={1.75} />
        </button>
      )}

      {/* Main — sem header, conteúdo começa do topo em desktop */}
      <div className="lg:ml-[260px] flex flex-col min-h-screen">
        {/* Faixa de visualização de conta (super_admin · read-only) */}
        <ImpersonationBanner />

        <main className="flex-1 px-4 pt-20 pb-5 sm:px-6 sm:pt-20 sm:pb-6 lg:px-8 lg:py-8 lg:pt-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
