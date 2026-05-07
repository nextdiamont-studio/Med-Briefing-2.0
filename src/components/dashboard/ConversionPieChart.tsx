import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import type { ConversionData } from '../../lib/dashboard-types';

interface ConversionPieChartProps {
  data: ConversionData;
}

const COLORS = {
  wins: '#22C55E',
  losses: '#EF4444',
};

export function ConversionPieChart({ data }: ConversionPieChartProps) {
  const chartData = [
    { name: 'Vendas Realizadas', value: data.wins, color: COLORS.wins },
    { name: 'Vendas Perdidas', value: data.losses, color: COLORS.losses },
  ];

  const total = data.wins + data.losses;

  if (total === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-[#6B7A7D]">
        Nenhum dado disponível
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-[#E0F7FB] p-6">
      <h3 className="text-lg font-semibold text-[#414749] mb-4">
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
              border: '1px solid #E0F7FB',
              borderRadius: '14px',
              boxShadow: '0 4px 6px rgba(65,71,73,0.07)',
            }}
          />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
      <div className="mt-4 text-center">
        <p className="text-sm text-[#6B7A7D]">
          Taxa de Conversão:{' '}
          <span className="font-bold tabular-nums text-[#22C55E]">
            {data.conversionRate.toFixed(1)}%
          </span>
        </p>
      </div>
    </div>
  );
}
