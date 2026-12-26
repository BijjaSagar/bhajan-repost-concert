import { AISLE, CHAIR_W, chairRowZ, GOLD_END, SIDE, SILVER_END, SILVER_START, SOFA_W, sofas } from '../lib/plan';

/** The venue plan, drawn to the same measurements as the layout drawing. */
export function SeatPlan() {
  const w = SIDE * 2 + 13.5, top = -8, h = SILVER_END + 2.5 - top, mid = (GOLD_END + SILVER_START) / 2;
  return (
    <svg className="plan" viewBox={`${-SIDE - 1.5} ${top} ${w} ${h}`} role="img" aria-label="Seating plan. The stage is at the front, then six rows of Gold sofas, then 26 rows of Silver chairs, with a walkway down the middle. The VIP entrance is beside the Gold section and the main entrance beside the Silver section.">
      <rect x="-8.7" y="-6.6" width="17.4" height="7" rx=".3" fill="#2b0f45" /><text x="0" y="-2.4" fill="#fff" fontSize="2">Stage</text>
      <rect x={-AISLE + 0.2} y="1.6" width={AISLE * 2 - 0.4} height={SILVER_END - 1.6} fill="#8c51ad" opacity=".25" />
      {sofas.map((s) => <rect key={`${s.x},${s.z}`} x={s.x - SOFA_W / 2 + 0.07} y={s.z - 0.42} width={SOFA_W - 0.14} height=".8" rx=".18" fill="#e5a62b" />)}
      {chairRowZ.flatMap((z) => [-SIDE, AISLE].map((x) => <line key={`${x},${z}`} x1={x + 0.05} x2={x + SIDE - AISLE} y1={z} y2={z} stroke="#5f74b8" strokeWidth=".5" strokeDasharray={`${CHAIR_W - 0.1} .1`} />))}
      <g className="lab">
        {([['Gold', 8.9, '#e5a62b'], ['Silver', mid + 15.5, '#5f74b8']] as const).map(([t, y, c]) => <g key={t}><rect x={-10.2} y={y - 1.75} width="6.6" height="2.7" rx=".5" fill={c} stroke="#fef8ec" strokeWidth=".35" /><text x="-6.9" y={y + 0.28} fill={t === 'Gold' ? '#2b0f45' : '#fff'} fontSize="1.9">{t}</text></g>)}
      </g>
      {([['VIP', 'entrance', 6.4], ['Main', 'entrance', 28]] as const).map(([a, b, y]) => <g key={a}><path d={`M${SIDE + 2.6} ${y}h-1.9m.8-.8l-.8.8.8.8`} stroke="#ff863f" strokeWidth=".4" fill="none" /><text x={SIDE + 2.9} y={y - 0.1} textAnchor="start" fontSize="1.25" fill="#2b0f45" style={{ textAnchor: 'start' }}><tspan>{a}</tspan><tspan x={SIDE + 2.9} dy="1.4">{b}</tspan></text></g>)}
    </svg>
  );
}
