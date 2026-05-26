'use client';

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

import { Card } from '@/components/ui/card';

const colors = ['#22d3ee', '#38bdf8', '#34d399', '#fb7185', '#94a3b8'];

export function StatusChart({ data }: { data: Array<{ status: string; count: number }> }) {
  return (
    <Card className="h-full">
      <div className="mb-4">
        <p className="kicker">Processing mix</p>
        <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">Pipeline status distribution</h3>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr] xl:items-center">
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="count" nameKey="status" innerRadius={72} outerRadius={108} paddingAngle={4}>
                {data.map((entry, index) => (
                  <Cell key={entry.status} fill={colors[index % colors.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: 'var(--panel-strong)',
                  border: '1px solid var(--line)',
                  borderRadius: 18,
                  color: 'var(--text)',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-3">
          {data.map((item, index) => (
            <div
              key={item.status}
              className="soft-panel flex items-center justify-between rounded-[22px] px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />
                <span className="capitalize text-[color:var(--text)]">{item.status}</span>
              </div>
              <span className="text-sm text-[color:var(--muted)]">{item.count}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
