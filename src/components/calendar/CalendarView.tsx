import { useState, useMemo } from 'react'
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, CalendarClock } from 'lucide-react'

interface CalendarViewProps {
  selectedDate: Date
  onSelectDate: (date: Date) => void
  /** Mapa 'yyyy-MM-dd' -> quantidade de eventos no dia. */
  entriesCount: Record<string, number>
}

/**
 * Grade mensal de calendário. Layout portado do Pré-Vendas System,
 * restilizado para os tokens do Med-Briefing (paleta verde + dark mode
 * via overrides globais do index.css).
 */
export function CalendarView({ selectedDate, onSelectDate, entriesCount }: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(selectedDate)
  const today = new Date()

  const goToPrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1))
  const goToNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1))
  const goToToday = () => {
    setCurrentMonth(new Date())
    onSelectDate(new Date())
  }

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(monthStart)
    const startDate = startOfWeek(monthStart, { weekStartsOn: 0 })
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 0 })

    const days: Date[] = []
    let day = startDate
    while (day <= endDate) {
      days.push(day)
      day = addDays(day, 1)
    }
    return days
  }, [currentMonth])

  const weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

  return (
    <div className="bg-white border border-[#DCFCE7] rounded-2xl shadow-sm p-5">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <button
            onClick={goToPrevMonth}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-[#6B7A7D] hover:bg-[#F0FDF4] transition-colors"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="text-lg font-bold text-[#414749] min-w-[180px] text-center capitalize">
            {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
          </h2>
          <button
            onClick={goToNextMonth}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-[#6B7A7D] hover:bg-[#F0FDF4] transition-colors"
            aria-label="Próximo mês"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <button
          onClick={goToToday}
          className="px-3 py-1.5 rounded-xl border border-[#DCFCE7] text-[#414749] text-sm font-medium hover:bg-[#F0FDF4] transition-colors"
        >
          Hoje
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 mb-2">
        {weekDays.map((day) => (
          <div key={day} className="text-center text-xs font-medium text-[#6B7A7D] py-2">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((day, idx) => {
          const dateKey = format(day, 'yyyy-MM-dd')
          const isCurrentMonth = isSameMonth(day, currentMonth)
          const isSelected = isSameDay(day, selectedDate)
          const isToday = isSameDay(day, today)
          const count = entriesCount[dateKey] || 0

          return (
            <button
              key={idx}
              onClick={() => onSelectDate(day)}
              className={`relative flex flex-col items-center justify-center min-h-[64px] rounded-xl transition-all ${
                isCurrentMonth ? '' : 'opacity-40'
              } ${
                isSelected
                  ? 'bg-[#22C55E] text-white'
                  : 'text-[#414749] hover:bg-[#F0FDF4]'
              } ${isToday && !isSelected ? 'ring-2 ring-[#22C55E]/50' : ''}`}
            >
              <span className={`text-base ${isToday ? 'font-bold' : ''}`}>{format(day, 'd')}</span>
              {count > 0 && (
                <div
                  className={`flex items-center gap-0.5 mt-1 text-[11px] font-medium ${
                    isSelected ? 'text-white/90' : 'text-[#22C55E]'
                  }`}
                >
                  <CalendarClock className="w-3 h-3" />
                  <span>{count}</span>
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
