interface RackRailProps {
  height: number;
  side: 'left' | 'right';
}

export function RackRail({ height, side }: RackRailProps) {
  const screwCount = Math.max(2, Math.floor(height / 60));
  const screws = Array.from({ length: screwCount }, (_, i) => i);

  return (
    <div
      className="rack-rail-texture flex flex-col items-center py-2 shrink-0"
      style={{
        width: 24,
        minHeight: height,
        borderLeft: side === 'right' ? '1px solid rgba(255,255,255,0.05)' : undefined,
        borderRight: side === 'left' ? '1px solid rgba(255,255,255,0.05)' : undefined,
      }}
    >
      {screws.map(i => (
        <div
          key={i}
          className="rack-screw my-auto"
          style={{ marginTop: i === 0 ? 8 : 'auto', marginBottom: i === screwCount - 1 ? 8 : 'auto' }}
        />
      ))}
    </div>
  );
}
