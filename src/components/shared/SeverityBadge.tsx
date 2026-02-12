// SeverityBadge - Badge visual para níveis de severidade/intensidade
import { AlertTriangle, AlertCircle, CheckCircle } from 'lucide-react';

type SeverityLevel = 'alta' | 'alto' | 'média' | 'médio' | 'baixa' | 'baixo';

interface SeverityBadgeProps {
  level: SeverityLevel | string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  variant?: 'default' | 'outline' | 'subtle';
}

const SEVERITY_CONFIG: Record<string, {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: typeof AlertTriangle;
}> = {
  alta: {
    label: 'Alta',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    borderColor: 'border-red-300 dark:border-red-700',
    icon: AlertTriangle,
  },
  alto: {
    label: 'Alto',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    borderColor: 'border-red-300 dark:border-red-700',
    icon: AlertTriangle,
  },
  média: {
    label: 'Média',
    color: 'text-yellow-700 dark:text-yellow-400',
    bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
    borderColor: 'border-yellow-300 dark:border-yellow-700',
    icon: AlertCircle,
  },
  médio: {
    label: 'Médio',
    color: 'text-yellow-700 dark:text-yellow-400',
    bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
    borderColor: 'border-yellow-300 dark:border-yellow-700',
    icon: AlertCircle,
  },
  baixa: {
    label: 'Baixa',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    borderColor: 'border-green-300 dark:border-green-700',
    icon: CheckCircle,
  },
  baixo: {
    label: 'Baixo',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    borderColor: 'border-green-300 dark:border-green-700',
    icon: CheckCircle,
  },
};

const SIZE_CLASSES = {
  sm: {
    container: 'px-1.5 py-0.5 text-xs',
    icon: 'w-3 h-3',
  },
  md: {
    container: 'px-2 py-0.5 text-xs',
    icon: 'w-3.5 h-3.5',
  },
  lg: {
    container: 'px-2.5 py-1 text-sm',
    icon: 'w-4 h-4',
  },
};

export function SeverityBadge({
  level,
  size = 'md',
  showIcon = false,
  variant = 'default',
}: SeverityBadgeProps) {
  const normalizedLevel = level?.toLowerCase();
  const config = SEVERITY_CONFIG[normalizedLevel];

  if (!config) {
    return (
      <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-400">
        {level || 'N/A'}
      </span>
    );
  }

  const Icon = config.icon;
  const sizeClasses = SIZE_CLASSES[size];

  const variantClasses = {
    default: `${config.bgColor} ${config.color}`,
    outline: `bg-transparent border ${config.borderColor} ${config.color}`,
    subtle: `${config.bgColor} ${config.color} opacity-80`,
  };

  return (
    <span
      className={`
        inline-flex items-center gap-1 rounded font-medium
        ${variantClasses[variant]} ${sizeClasses.container}
      `}
    >
      {showIcon && <Icon className={sizeClasses.icon} />}
      <span>{config.label}</span>
    </span>
  );
}

// Export helper function
export function getSeverityColor(level: string): string {
  const normalizedLevel = level?.toLowerCase();
  const config = SEVERITY_CONFIG[normalizedLevel];
  return config ? `${config.bgColor} ${config.color}` : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-400';
}

export default SeverityBadge;
