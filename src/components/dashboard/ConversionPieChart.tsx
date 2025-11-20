import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import type { ConversionData } from '../../lib/dashboard-types';

interface ConversionPieChartProps {
  data: ConversionData;
}

const COLORS = {
  wins: '#10b981', // green-500
  losses: '#ef4444', // red-500
};

export function ConversionPieChart({ data }: ConversionPieChartProps) {
  const chartData = [
    { name: 'Vendas Realizadas', value: data.wins, color: COLORS.wins },
    { name: 'Vendas Perdidas', value: data.losses, color: COLORS.losses },
  ];

  const total = data.wins + data.losses;

  if (total === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-neutral-500">
        Nenhum dado disponível
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-6">
      <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4">
        Conversão de Vendas
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            fill="#8884d8"
            paddingAngle={2}
            dataKey="value"
            label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: number) => [`${value} consultas`, '']}
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
            }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-4 text-center">
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Taxa de Conversão:{' '}
          <span className="font-bold text-green-600 dark:text-green-400">
            {data.conversionRate.toFixed(1)}%
          </span>
        </p>
      </div>
    </div>
  );
}
