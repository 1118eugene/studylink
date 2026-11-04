import { useEffect, useState } from 'react';

function formatWorkspaceDate(date: Date) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export default function WorkspaceToday() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <p className="workspace-today">
      <span aria-hidden="true">Today</span>
      <time dateTime={now.toISOString()}>{formatWorkspaceDate(now)}</time>
    </p>
  );
}
