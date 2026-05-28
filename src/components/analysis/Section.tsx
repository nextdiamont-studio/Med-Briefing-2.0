// Section Component - Card section wrapper Pabau

import { ReactNode } from 'react';

interface SectionProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  className?: string;
}

export function Section({
  title,
  subtitle,
  children,
  variant = 'default',
  className = '',
}: SectionProps) {
  const variantBorder = {
    default: 'border-l-transparent',
    success: 'border-l-[#22C55E]',
    warning: 'border-l-[#F59E0B]',
    danger: 'border-l-[#EF4444]',
    info: 'border-l-[#22C55E]',
  };

  return (
    <div
      className={`bg-white rounded-[14px] shadow-sm border-l-[3px] ${variantBorder[variant]} p-5 sm:p-6 ${className}`}
    >
      <div className="mb-4 pb-3 border-b border-[#F0FDF4]">
        <h3 className="text-[16px] font-bold text-[#414749]">{title}</h3>
        {subtitle && (
          <p className="mt-1 text-[13px] text-[#6B7A7D]">{subtitle}</p>
        )}
      </div>
      <div className="space-y-4 text-[14px] text-[#414749] leading-relaxed">{children}</div>
    </div>
  );
}
