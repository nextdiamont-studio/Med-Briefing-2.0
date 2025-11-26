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
    bg: 'bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-900/20 dark:to-pink-900/20',
    border: 'border-rose-200 dark:border-rose-800',
    borderSelected: 'border-rose-500 dark:border-rose-400',
    icon: 'text-rose-600 dark:text-rose-400',
    iconBg: 'bg-rose-100 dark:bg-rose-900/50',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300',
    ring: 'ring-rose-500',
  },
  violet: {
    bg: 'bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20',
    border: 'border-violet-200 dark:border-violet-800',
    borderSelected: 'border-violet-500 dark:border-violet-400',
    icon: 'text-violet-600 dark:text-violet-400',
    iconBg: 'bg-violet-100 dark:bg-violet-900/50',
    badge: 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300',
    ring: 'ring-violet-500',
  },
  emerald: {
    bg: 'bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/20 dark:to-teal-900/20',
    border: 'border-emerald-200 dark:border-emerald-800',
    borderSelected: 'border-emerald-500 dark:border-emerald-400',
    icon: 'text-emerald-600 dark:text-emerald-400',
    iconBg: 'bg-emerald-100 dark:bg-emerald-900/50',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
    ring: 'ring-emerald-500',
  },
};

export function ScriptCard({ script, isSelected, onClick }: ScriptCardProps) {
  const Icon = iconMap[script.icon];
  const colors = colorMap[script.color];

  return (
    <button
      onClick={onClick}
      className={`
        w-full text-left p-5 rounded-xl border-2 transition-all duration-300
        ${colors.bg}
        ${isSelected ? colors.borderSelected : colors.border}
        ${isSelected ? `ring-2 ${colors.ring} ring-offset-2 dark:ring-offset-neutral-900` : ''}
        hover:shadow-lg hover:scale-[1.02] active:scale-[0.98]
      `}
    >
      <div className="flex items-start gap-4">
        {/* Icon */}
        <div className={`p-3 rounded-xl ${colors.iconBg}`}>
          <Icon className={`w-6 h-6 ${colors.icon}`} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-bold text-neutral-900 dark:text-white truncate">
              {script.shortTitle}
            </h3>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors.badge}`}>
              {script.totalSteps} {script.totalSteps === 1 ? 'passo' : 'passos'}
            </span>
          </div>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2">
            {script.description}
          </p>
        </div>
      </div>

      {/* Selected indicator */}
      {isSelected && (
        <div className={`mt-3 pt-3 border-t ${colors.border}`}>
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Visualizando script abaixo
          </p>
        </div>
      )}
    </button>
  );
}
