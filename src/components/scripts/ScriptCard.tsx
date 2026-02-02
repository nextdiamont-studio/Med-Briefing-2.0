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
    border: 'border-primary-200 dark:border-primary-800',
    borderSelected: 'border-primary-500 dark:border-primary-400',
    icon: 'text-primary-600 dark:text-primary-400',
    iconBg: 'bg-primary-100 dark:bg-primary-900/50',
    badge: 'bg-primary-100 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300',
    ring: 'ring-primary-500',
  },
  violet: {
    bg: 'bg-gradient-to-br from-secondary-50 to-secondary-100 dark:from-secondary-900/20 dark:to-secondary-800/20',
    border: 'border-secondary-200 dark:border-secondary-700',
    borderSelected: 'border-secondary-500 dark:border-secondary-400',
    icon: 'text-secondary-600 dark:text-secondary-400',
    iconBg: 'bg-secondary-100 dark:bg-secondary-900/50',
    badge: 'bg-secondary-100 text-secondary-700 dark:bg-secondary-900/50 dark:text-secondary-300',
    ring: 'ring-secondary-500',
  },
  emerald: {
    bg: 'bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20',
    border: 'border-primary-300 dark:border-primary-700',
    borderSelected: 'border-primary-600 dark:border-primary-500',
    icon: 'text-primary-700 dark:text-primary-400',
    iconBg: 'bg-primary-100 dark:bg-primary-900/50',
    badge: 'bg-primary-100 text-primary-800 dark:bg-primary-900/50 dark:text-primary-300',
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
