import { Pie, PieChart } from 'recharts'

export default function DistributionDonut({
  data,
}: {
  data: { label: string; value: number; fill: string }[]
}) {
  return (
    <PieChart width={200} height={200} accessibilityLayer={false}>
      <Pie
        data={data}
        rootTabIndex={-1}
        dataKey="value"
        nameKey="label"
        startAngle={90}
        endAngle={-270}
        innerRadius={64}
        outerRadius={94}
        stroke="var(--card)"
        strokeWidth={2}
        isAnimationActive={false}
      />
    </PieChart>
  )
}
