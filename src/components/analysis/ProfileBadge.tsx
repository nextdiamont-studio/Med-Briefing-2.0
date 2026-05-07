// Profile Badge Component - Pabau radius-full DISC

type BehavioralProfileType = 'Dominante' | 'Influente' | 'Estável' | 'Analítico' | 'Não Identificado';

interface ProfileBadgeProps {
  profile: BehavioralProfileType;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export function ProfileBadge({ profile, size = 'md', showIcon = true }: ProfileBadgeProps) {
  const profileConfig: Record<
    BehavioralProfileType,
    { fg: string; bg: string; icon: string; label: string }
  > = {
    'Dominante': {
      fg: 'text-[#DC2626]',
      bg: 'bg-[#FEE2E2]',
      icon: '🎯',
      label: 'Dominante',
    },
    'Influente': {
      fg: 'text-[#D97706]',
      bg: 'bg-[#FEF3C7]',
      icon: '✨',
      label: 'Influente',
    },
    'Estável': {
      fg: 'text-[#16A34A]',
      bg: 'bg-[#DCFCE7]',
      icon: '🤝',
      label: 'Estável',
    },
    'Analítico': {
      fg: 'text-[#0D8FAD]',
      bg: 'bg-[#E0F7FB]',
      icon: '📊',
      label: 'Analítico',
    },
    'Não Identificado': {
      fg: 'text-[#6B7A7D]',
      bg: 'bg-[#F0F8FA]',
      icon: '❓',
      label: 'Não Identificado',
    },
  };

  const config = profileConfig[profile] || profileConfig['Não Identificado'];

  const sizeClasses = {
    sm: 'text-[11px] px-2 py-0.5',
    md: 'text-[12px] px-2.5 py-1',
    lg: 'text-[14px] px-3.5 py-1.5',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${config.fg} ${config.bg} ${sizeClasses[size]}`}
    >
      {showIcon && <span>{config.icon}</span>}
      <span>{config.label}</span>
    </span>
  );
}
