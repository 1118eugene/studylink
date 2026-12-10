import { illustrativeLearningActivityPreview } from '@studylink/shared';
import type { LearningAnalytics } from '../types/learningAnalytics';

type ActivityItem = { title: string; views: number };
type ActivityMetric = { value: number; label: string };

type LearningActivityPanelViewProps = {
  analytics: LearningAnalytics;
  dailyActivity: Array<{ date: string; views: number }>;
  totalActivity: number;
  title: string;
  activityLabel: string;
  activityHeading: string;
  topHeading: string;
  emptyTopText: string;
  fullHistoryDescription: string;
  metrics: ActivityMetric[];
  topItems: ActivityItem[];
};

export function LearningActivityPanelView({
  analytics,
  dailyActivity,
  totalActivity,
  title,
  activityLabel,
  activityHeading,
  topHeading,
  emptyTopText,
  fullHistoryDescription,
  metrics,
  topItems,
}: LearningActivityPanelViewProps) {
  const chartWidth = 600;
  const chartHeight = 220;
  const left = 42;
  const right = 588;
  const top = 14;
  const bottom = 184;
  const sourceByDate = new Map(dailyActivity.map((day) => [day.date, day.views]));
  const hasRecordedActivity = totalActivity > 0 || dailyActivity.some((day) => day.views > 0);
  const activeLearningDays = dailyActivity.filter((day) => day.views > 0).length;
  const useIllustrativeTrend = activeLearningDays < 3;
  const normalizedDaily = Array.from({ length: 30 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - (29 - index));
    const isoDate = date.toISOString().slice(0, 10);
    return { date: isoDate, views: sourceByDate.get(isoDate) || 0 };
  });
  const chartDaily = normalizedDaily.map((day, index) => ({
    ...day,
    views: useIllustrativeTrend ? illustrativeLearningActivityPreview[index] || 0 : day.views,
  }));
  const maxViews = Math.max(1, ...chartDaily.map((day) => day.views));
  const tickSteps = Math.min(3, maxViews);
  const getPoints = (values: number[]) => values.map((value, index) => {
    const x = left + (chartDaily.length > 1 ? index * (right - left) / (chartDaily.length - 1) : 0);
    const y = bottom - value * (bottom - top) / maxViews;
    return { x, y };
  });
  const movingAverage = chartDaily.map((_, index) => {
    const window = chartDaily.slice(Math.max(0, index - 6), index + 1);
    return window.reduce((total, day) => total + day.views, 0) / window.length;
  });
  const getSmoothPath = (values: number[]) => {
    const points = getPoints(values);
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
    return points.slice(1).reduce((path, point, index) => {
      const previous = points[index];
      const midX = (previous.x + point.x) / 2;
      return `${path} C ${midX} ${previous.y}, ${midX} ${point.y}, ${point.x} ${point.y}`;
    }, `M ${points[0].x} ${points[0].y}`);
  };
  const linePath = getSmoothPath(chartDaily.map((day) => day.views));
  const averagePath = getSmoothPath(movingAverage);
  const dateLabels = [...new Set([0, Math.floor((normalizedDaily.length - 1) / 2), normalizedDaily.length - 1])]
    .map((index) => normalizedDaily[index])
    .filter((day): day is LearningAnalytics['daily'][number] => Boolean(day));
  const dateLabelIndices = dateLabels.map((day) => normalizedDaily.indexOf(day));
  const topViews = Math.max(1, ...topItems.map((item) => item.views));

  return (
    <section className="detail-panel dashboard-learning-activity" aria-labelledby="learning-activity-heading">
      <div className="section-header dashboard-learning-activity-header">
        <div>
          <h2 id="learning-activity-heading">{title}</h2>
          <p>{useIllustrativeTrend
            ? hasRecordedActivity
              ? 'Limited history — illustrative trend shown; the counts above reflect actual activity.'
              : 'Illustrative preview — real peaks appear as activity is recorded.'
            : fullHistoryDescription}</p>
        </div>
        <span className="panel-pill">Last 30 days</span>
      </div>
      <div className="dashboard-learning-metrics">
        {metrics.map((item) => (
          <div className="dashboard-learning-metric" key={item.label}>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
      <div className="dashboard-learning-grid">
        <div className="dashboard-learning-chart-wrap">
          <h3>{activityHeading}</h3>
          <svg
            className="dashboard-learning-chart"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label={`Daily ${activityLabel} over the last ${analytics.periodDays} days${useIllustrativeTrend ? ', illustrative trend due to limited history' : ''}`}
          >
            {Array.from({ length: tickSteps + 1 }, (_, step) => {
              const y = top + step * (bottom - top) / tickSteps;
              const value = Math.round(maxViews * (tickSteps - step) / tickSteps);
              return (
                <g key={step}>
                  <line x1={left} x2={right} y1={y} y2={y} className="dashboard-learning-gridline" />
                  <text x={left - 10} y={y + 4} textAnchor="end" className="dashboard-learning-axis-label">{value}</text>
                </g>
              );
            })}
            {dateLabelIndices.map((index) => {
              const x = left + (normalizedDaily.length > 1 ? index * (right - left) / (normalizedDaily.length - 1) : 0);
              return <line key={`grid-${index}`} x1={x} x2={x} y1={top} y2={bottom} className="dashboard-learning-gridline" />;
            })}
            {linePath ? <path d={linePath} className="dashboard-learning-line" /> : null}
            {averagePath ? <path d={averagePath} className="dashboard-learning-average-line" /> : null}
            {getPoints(chartDaily.map((day) => day.views)).map((point, index) => ({ point, index })).filter(({ index }) => index % 7 === 0 || index === chartDaily.length - 1).map(({ point, index }) => (
              <circle key={`point-${index}`} cx={point.x} cy={point.y} r="4" className="dashboard-learning-point">
                <title>{chartDaily[index]?.date}: {chartDaily[index]?.views || 0} daily {activityLabel}</title>
              </circle>
            ))}
            {dateLabels.map((day) => {
              const index = normalizedDaily.indexOf(day);
              const x = left + (normalizedDaily.length > 1 ? index * (right - left) / (normalizedDaily.length - 1) : 0);
              return (
                <text key={day.date} x={x} y={chartHeight - 8} textAnchor="middle" className="dashboard-learning-axis-label">
                  {new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })}
                </text>
              );
            })}
          </svg>
          <div className="dashboard-learning-chart-legend" aria-label="Chart legend">
            <span className="dashboard-learning-legend-item is-daily">{useIllustrativeTrend ? 'Illustrative trend' : activityHeading}</span>
            <span className="dashboard-learning-legend-item is-average">{useIllustrativeTrend ? 'Illustrative 7-day average' : '7-day average'}</span>
          </div>
          <div className="dashboard-learning-series-values" aria-label="Latest chart values">
            <span><strong>{activityHeading}</strong>: {normalizedDaily[normalizedDaily.length - 1]?.views || 0}</span>
            <span><strong>7-day average</strong>: {Math.round(normalizedDaily.slice(-7).reduce((total, day) => total + day.views, 0) / 7)}</span>
          </div>
        </div>
        <div className="dashboard-learning-top">
          <h3>{topHeading}</h3>
          {topItems.length === 0 ? (
            <p className="dashboard-empty-copy">{emptyTopText}</p>
          ) : (
            <ol>
              {topItems.map((item) => (
                <li key={item.title}>
                  <div className="dashboard-learning-material-label">
                    <span>{item.title}</span>
                    <strong>{item.views}</strong>
                  </div>
                  <span className="dashboard-learning-material-track" aria-hidden="true">
                    <span style={{ width: `${item.views * 100 / topViews}%` }} />
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}
