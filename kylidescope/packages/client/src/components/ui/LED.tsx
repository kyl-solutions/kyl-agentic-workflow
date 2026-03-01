interface LEDProps {
  color?: string;
  on?: boolean;
  size?: number;
}

export function LED({ color = '#22c55e', on = true, size = 8 }: LEDProps) {
  return (
    <div
      className="rounded-full shrink-0"
      style={{
        width: size,
        height: size,
        backgroundColor: on ? color : '#333',
        boxShadow: on ? `0 0 ${size}px ${color}80, inset 0 -1px 2px rgba(0,0,0,0.3)` : 'inset 0 1px 2px rgba(0,0,0,0.5)',
      }}
    />
  );
}
