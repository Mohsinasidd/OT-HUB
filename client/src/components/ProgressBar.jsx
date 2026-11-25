export default function ProgressBar({ value, max }) {
  const safeMax = max > 0 ? max : 1;
  const percent = Math.min(100, Math.round((value / safeMax) * 100));
  const isOverCap = value > max;

  return (
    <div className="progress-wrapper">
      <div className="progress-track">
        <div
          className={`progress-fill ${isOverCap ? 'progress-fill-danger' : ''}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="progress-label">
        {value}h / {max}h
      </span>
    </div>
  );
}
