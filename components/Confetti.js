const colors = ['#c6f5cd', '#ffab94', '#edd184', '#c6afe5'];

export default function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 42 }, (_, i) => (
        <i key={i} style={{
          left: `${(i * 37) % 101}%`,
          backgroundColor: colors[i % colors.length],
          animationDelay: `${(i % 8) * 65}ms`,
          '--drift': `${(i * 29) % 110 - 55}px`,
          '--spin': `${i % 2 ? 410 : -320}deg`,
        }} />
      ))}
    </div>
  );
}
