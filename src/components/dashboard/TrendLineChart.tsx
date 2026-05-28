import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import type { TrendDataPoint } from '../../lib/dashboard-types';

interface TrendLineChartProps {
  data: TrendDataPoint[];
}

export function TrendLineChart({ data }: TrendLineChartProps) {
  if (data.length === 0) {
    return (
      <div className="stat-card rounded-xl p-6">
        <h3 className="text-lg font-semibold text-[#414749] mb-4">
          Tendência ao Longo do Tempo
        </h3>
        <div className="flex items-center justify-center h-[300px] text-[#6B7A7D]">
          Nenhum dado disponível
        </div>
      </div>
    );
  }

  return (
    <div className="stat-card rounded-xl p-6">
      <h3 className="text-lg font-semibold text-[#414749] mb-4">
        Tendência de Conversão ao Longo do Tempo
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorConversion" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22C55E" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#DCFCE7" />
          <XAxis
            dataKey="monthLabel"
            stroke="#6B7A7D"
            style={{ fontSize: '12px' }}
          />
          <YAxis
            stroke="#6B7A7D"
            style={{ fontSize: '12px' }}
            label={{ value: 'Taxa de Conversão (%)', angle: -90, position: 'insideLeft' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #DCFCE7',
              borderRadius: '14px',
              boxShadow: '0 4px 6px rgba(65,71,73,0.07)',
            }}
            formatter={(value: number) => [`${value.toFixed(1)}%`, 'Taxa de Conversão']}
          />
          <Area
            type="monotone"
            dataKey="conversionRate"
            stroke="#22C55E"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorConversion)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
