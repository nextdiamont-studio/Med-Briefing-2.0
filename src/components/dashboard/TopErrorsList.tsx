import { AlertCircle } from 'lucide-react';
import type { TopError } from '../../lib/dashboard-types';

interface TopErrorsListProps {
  data: TopError[];
}

export function TopErrorsList({ data }: TopErrorsListProps) {
  if (data.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6">
        <h3 className="text-lg font-semibold text-neutral-900 mb-4 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-500" />
          Top Erros Mais Frequentes
        </h3>
        <div className="flex items-center justify-center h-[200px] text-neutral-500">
          Nenhum erro registrado
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-6">
      <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
        <AlertCircle className="w-5 h-5 text-red-500" />
        Top {Math.min(data.length, 10)} Erros Mais Frequentes
      </h3>
      <div className="space-y-3">
        {data.slice(0, 10).map((error, index) => (
          <div key={index} className="flex items-start gap-3">
            <div className="flex-shrink-0 w-6 h-6 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 flex items-center justify-center text-xs font-bold">
              {index + 1}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-neutral-700 dark:text-neutral-300 line-clamp-2">{error.error}</p>
              <div className="mt-1 flex items-center gap-2">
                <div className="flex-1 h-2 bg-neutral-100 dark:bg-neutral-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-500 dark:bg-red-600 rounded-full"
                    style={{ width: `${error.percentage}%` }}
                  ></div>
                </div>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 flex-shrink-0">
                  {error.count}x ({error.percentage.toFixed(1)}%)
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
