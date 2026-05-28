import { ClipboardList, BookOpen, Target } from 'lucide-react';
import type { Script } from './scriptsData';

interface ScriptCardProps {
  script: Script;
  isSelected: boolean;
  onClick: () => void;
}

const iconMap = {
  clipboard: ClipboardList,
  book: BookOpen,
  target: Target,
};

const colorMap = {
  rose: {
    bg: 'bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20',
    border: 'border-[#DCFCE7] dark:border-primary-800',
    borderSelected: 'border-[#22C55E] dark:border-[#22C55E]',
    icon: 'text-[#22C55E] dark:text-[#22C55E]',
    iconBg: 'bg-[#DCFCE7] dark:bg-primary-900/50',
    badge: 'bg-[#DCFCE7] text-[#16A34A] dark:bg-primary-900/50 dark:text-primary-300',
    ring: 'ring-[#22C55E]',
  },
  violet: {
    bg: 'bg-gradient-to-br from-secondary-50 to-secondary-100 dark:from-secondary-900/20 dark:to-secondary-800/20',
    border: 'border-[#DCFCE7] dark:border-secondary-700',
    borderSelected: 'border-secondary-500 dark:border-secondary-400',
    icon: 'text-[#22C55E] dark:text-secondary-400',
    iconBg: 'bg-[#DCFCE7] dark:bg-secondary-900/50',
    badge: 'bg-[#DCFCE7] text-[#16A34A] dark:bg-secondary-900/50 dark:text-secondary-300',
    ring: 'ring-secondary-500',
  },
  emerald: {
    bg: 'bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20',
    border: 'border-[#DCFCE7] dark:border-primary-700',
    borderSelected: 'border-[#22C55E] dark:border-[#22C55E]',
    icon: 'text-[#16A34A] dark:text-[#22C55E]',
    iconBg: 'bg-[#DCFCE7] dark:bg-primary-900/50',
    badge: 'bg-[#DCFCE7] text-[#16A34A] dark:bg-primary-900/50 dark:text-primary-300',
    ring: 'ring-primary-600',
  },
};

export function ScriptCard({ script, isSelected, onClick }: ScriptCardProps) {
  const Icon = iconMap[script.icon];
  const colors = colorMap[script.color];

  return (
    <button
      onClick={onClick}
      className={`
        w-full text-left p-5 rounded-[14px] border-2 transition-all duration-300
        ${colors.bg}
        ${isSelected ? colors.borderSelected : colors.border}
        ${isSelected ? `ring-2 ${colors.ring} ring-offset-2 dark:ring-offset-neutral-900` : ''}
        hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]
      `}
    >
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className={`p-3 rounded-[14px] ${colors.iconBg}`}>
          <Icon className={`w-6 h-6 ${colors.icon}`} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-bold text-[#414749] truncate">
              {script.shortTitle}
            </h3>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors.badge}`}>
              {script.totalSteps} {script.totalSteps === 1 ? 'passo' : 'passos'}
            </span>
          </div>
          <p className="text-sm text-[#6B7A7D] line-clamp-2">
            {script.description}
          </p>
        </div>
      </div>

      {/* Selected indicator */}
      {isSelected && (
        <div className={`mt-3 pt-3 border-t ${colors.border}`}>
          <p className="text-xs font-medium text-[#6B7A7D]">
            Visualizando script abaixo
          </p>
        </div>
      )}
    </button>
  );
}
