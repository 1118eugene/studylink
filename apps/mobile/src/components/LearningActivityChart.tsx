import { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import { illustrativeLearningActivityPreview } from '@studylink/shared';
import { useMobileTheme } from '../theme';
import type { LearningAnalytics } from '../types/api';

type ChartPoint = { x: number; y: number };

type LearningActivityChartProps = {
  analytics: LearningAnalytics;
  isAdmin: boolean;
};

function curvePoints(points: ChartPoint[]) {
  if (points.length < 2) return points;

  const curvedPoints = [points[0]];
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const controlX = (previous.x + current.x) / 2;
    const curveSteps = 3;

    for (let step = 1; step <= curveSteps; step += 1) {
      const t = step / curveSteps;
      const inverseT = 1 - t;
      curvedPoints.push({
        x: inverseT ** 3 * previous.x
          + 3 * inverseT ** 2 * t * controlX
          + 3 * inverseT * t ** 2 * controlX
          + t ** 3 * current.x,
        y: inverseT ** 3 * previous.y
          + 3 * inverseT ** 2 * t * previous.y
          + 3 * inverseT * t ** 2 * current.y
          + t ** 3 * current.y,
      });
    }
  }
  return curvedPoints;
}

function lineSegments(points: ChartPoint[], color: string, keyPrefix: string) {
  const smoothPoints = curvePoints(points);
  return smoothPoints.slice(1).map((point, index) => {
    const previous = smoothPoints[index];
    const dx = point.x - previous.x;
    const dy = point.y - previous.y;
    const length = Math.sqrt(dx * dx + dy * dy);

    return (
      <View
        key={`${keyPrefix}-${index}`}
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (previous.x + point.x - length) / 2,
          top: (previous.y + point.y - 2) / 2,
          width: length,
          height: 2,
          borderRadius: 2,
          backgroundColor: color,
          transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
        }}
      />
    );
  });
}

function formatDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function GroupJoinsChart({ analytics, isAdmin }: { analytics: LearningAnalytics; isAdmin: boolean }) {
  const { theme, colors, styles, sizes, spacing } = useMobileTheme();
  const [chartWidth, setChartWidth] = useState(0);
  const sourceByDate = new Map((analytics.groupDaily || []).map((day) => [day.date, day.joins]));
  const hasGroupAnalytics = !isAdmin
    || (typeof analytics.groupsJoined === 'number' && Array.isArray(analytics.groupDaily));
  const hasRecordedActivity = hasGroupAnalytics && (analytics.groupsJoined || 0) > 0;
  const normalizedDaily = Array.from({ length: 30 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - (29 - index));
    const isoDate = date.toISOString().slice(0, 10);
    return { date: isoDate, joins: sourceByDate.get(isoDate) || 0 };
  });
  const maxJoins = Math.max(1, ...normalizedDaily.map((day) => day.joins));
  const chartHeight = 136;
  const plotLeft = 28;
  const plotTop = 8;
  const plotBottom = 112;
  const plotRight = Math.max(plotLeft, chartWidth - 4);
  const plotWidth = plotRight - plotLeft;
  const tickSteps = Math.min(3, maxJoins);
  const chartDates = [0, Math.floor((normalizedDaily.length - 1) / 2), normalizedDaily.length - 1];
  const points = normalizedDaily.map((day, index) => ({
    x: plotLeft + index * plotWidth / (normalizedDaily.length - 1),
    y: plotBottom - day.joins * (plotBottom - plotTop) / maxJoins,
  }));
  const averagePoints = normalizedDaily.map((_, index) => {
    const window = normalizedDaily.slice(Math.max(0, index - 6), index + 1);
    const average = window.reduce((total, day) => total + day.joins, 0) / window.length;
    return {
      x: plotLeft + index * plotWidth / (normalizedDaily.length - 1),
      y: plotBottom - average * (plotBottom - plotTop) / maxJoins,
    };
  });
  const averageColor = theme === 'dark' ? '#F2A7C2' : '#F4AFC1';
  const latestAverage = normalizedDaily.slice(-7).reduce((total, day) => total + day.joins, 0) / 7;

  return (
    <View style={{ gap: spacing.gap, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.section }}>
      <View>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { fontSize: sizes.secondary, marginBottom: 2 }]}>
          {isAdmin ? 'Student group activity' : 'Groups you’ve joined'}
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>
          {!hasGroupAnalytics
            ? 'Student group-join history is not included in administrator analytics.'
            : hasRecordedActivity
              ? `Daily ${isAdmin ? 'student group' : 'group'} joins over the last ${analytics.periodDays} days`
              : isAdmin
                ? 'No student group joins have been recorded yet.'
                : 'No group activity recorded yet. Join a study group to start the trend.'}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel={hasGroupAnalytics
          ? `Daily ${isAdmin ? 'student group' : 'group'} joins over the last ${analytics.periodDays} days`
          : 'Student group-join history is not included in administrator analytics'}
        onLayout={(event: LayoutChangeEvent) => setChartWidth(event.nativeEvent.layout.width)}
        style={{ height: chartHeight, position: 'relative', overflow: 'hidden' }}
      >
        {chartWidth > 0 ? (
          <>
            {Array.from({ length: tickSteps + 1 }, (_, step) => {
              const y = plotTop + step * (plotBottom - plotTop) / tickSteps;
              const value = Math.round(maxJoins * (tickSteps - step) / tickSteps);
              return (
                <View key={`group-horizontal-${step}`}>
                  <View style={{ position: 'absolute', left: plotLeft, top: y, width: plotWidth, height: 1, backgroundColor: colors.border }} />
                  <Text
                    maxFontSizeMultiplier={1.3}
                    style={{ position: 'absolute', left: 0, top: y - 8, width: plotLeft - 5, color: colors.secondary, fontSize: sizes.muted, lineHeight: sizes.mutedLineHeight, textAlign: 'right' }}
                  >
                    {hasGroupAnalytics ? value : ''}
                  </Text>
                </View>
              );
            })}
            {chartDates.map((index) => {
              const x = plotLeft + index * plotWidth / (normalizedDaily.length - 1);
              return (
                <View key={`group-date-${normalizedDaily[index].date}`} style={{ position: 'absolute', left: x, top: plotTop, width: 1, height: plotBottom - plotTop, backgroundColor: colors.border }} />
              );
            })}
            {hasGroupAnalytics ? (
              <>
                {lineSegments(points, colors.blue, 'group-joins')}
                {lineSegments(averagePoints, averageColor, 'group-average')}
                {points.filter((_, index) => index % 7 === 0 || index === points.length - 1).map((point, index) => (
                  <View
                    key={`group-point-${index}`}
                    style={{ position: 'absolute', left: point.x - 3, top: point.y - 3, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.blue, borderWidth: 1, borderColor: '#FFFFFF' }}
                  />
                ))}
              </>
            ) : null}
          </>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {chartDates.map((index) => (
          <Text key={normalizedDaily[index].date} maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>
            {formatDay(normalizedDaily[index].date)}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.section }}>
        {[
          { color: colors.blue, label: isAdmin ? 'Student group joins' : 'Daily joins' },
          { color: averageColor, label: '7-day average' },
        ].map((item) => (
          <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 18, height: 3, borderRadius: 2, backgroundColor: item.color }} />
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>{item.label}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.gap }}>
        <View style={[styles.dashboardMetric, { flex: 1, minWidth: 120 }]}>
          <Text maxFontSizeMultiplier={1.3} style={{ color: colors.ink, fontSize: sizes.sectionTitle, fontWeight: '800' }}>
            {hasGroupAnalytics ? analytics.groupsJoined || 0 : '—'}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>
            {isAdmin ? 'Student group joins' : 'Groups joined'}
          </Text>
        </View>
        <View style={[styles.dashboardMetric, { flex: 1, minWidth: 120 }]}>
          <Text maxFontSizeMultiplier={1.3} style={{ color: colors.blue, fontSize: sizes.sectionTitle, fontWeight: '800' }}>
            {hasGroupAnalytics && hasRecordedActivity ? Math.round(latestAverage) : '—'}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>7-day average</Text>
        </View>
      </View>
    </View>
  );
}

export function LearningActivityChart({ analytics, isAdmin }: LearningActivityChartProps) {
  const { theme, colors, styles, sizes, spacing } = useMobileTheme();
  const [chartWidth, setChartWidth] = useState(0);
  const courseViewsByDate = new Map((analytics.courseDaily || []).map((day) => [day.date, day.views]));
  const dailyActivity = isAdmin
    ? analytics.daily
    : analytics.daily.map((day) => ({
      ...day,
      views: day.views + (courseViewsByDate.get(day.date) || 0),
    }));
  const sourceByDate = new Map(dailyActivity.map((day) => [day.date, day.views]));
  const learningEvents = isAdmin ? analytics.totalViews : analytics.totalViews + (analytics.courseOpens || 0);
  const hasRecordedActivity = learningEvents > 0 || dailyActivity.some((day) => day.views > 0);
  const activeLearningDays = dailyActivity.filter((day) => day.views > 0).length;
  const useIllustrativeTrend = activeLearningDays < 3;
  const topItems = isAdmin ? analytics.topMaterials : analytics.topCourses || [];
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
  const topMaterialViews = Math.max(1, ...topItems.map((item) => item.views));
  const chartHeight = 136;
  const plotLeft = 28;
  const plotTop = 8;
  const plotBottom = 112;
  const plotRight = Math.max(plotLeft, chartWidth - 4);
  const plotWidth = plotRight - plotLeft;
  const tickSteps = Math.min(3, maxViews);
  const chartDates = normalizedDaily.length > 1
    ? [...new Set([0, Math.floor((normalizedDaily.length - 1) / 2), normalizedDaily.length - 1])]
    : [0];
  const activityPoints = chartDaily.map((day, index) => ({
    x: plotLeft + (chartDaily.length > 1 ? index * plotWidth / (chartDaily.length - 1) : plotWidth / 2),
    y: plotBottom - day.views * (plotBottom - plotTop) / maxViews,
  }));
  const averagePoints = chartDaily.map((_, index) => {
    const windowStart = Math.max(0, index - 6);
    const window = chartDaily.slice(windowStart, index + 1);
    const average = window.reduce((total, day) => total + day.views, 0) / window.length;
    return {
      x: plotLeft + (chartDaily.length > 1 ? index * plotWidth / (chartDaily.length - 1) : plotWidth / 2),
      y: plotBottom - average * (plotBottom - plotTop) / maxViews,
    };
  });
  const trendColor = theme === 'dark' ? '#F2A7C2' : '#F4AFC1';
  const latestActualDays = normalizedDaily.slice(-7);
  const latestActualAverage = latestActualDays.reduce((total, day) => total + day.views, 0) / latestActualDays.length;
  const metrics = isAdmin
    ? [
      { label: 'Student opens', value: analytics.totalViews },
      { label: 'Active students', value: analytics.activeLearners || 0 },
      { label: 'Materials viewed', value: analytics.uniqueMaterials },
    ]
    : [
      { label: 'Learning events', value: learningEvents },
      { label: 'Active days', value: activeLearningDays },
      { label: 'Courses opened', value: analytics.uniqueCourses || 0 },
    ];

  return (
    <View style={[styles.dashboardCard, { gap: spacing.gap, marginBottom: spacing.section }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.gap }}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 2 }]}>
            {isAdmin ? 'Student material activity' : 'Your learning activity'}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>
            {useIllustrativeTrend
              ? hasRecordedActivity
                ? 'Limited history — illustrative trend shown; the counts above reflect actual activity.'
                : 'Illustrative preview — real peaks appear as learning activity is recorded.'
              : `${isAdmin ? 'Learning material' : 'Course and resource'} opens over the last ${analytics.periodDays} days`}
          </Text>
        </View>
        <View style={{ borderRadius: 999, paddingHorizontal: 10, minHeight: 28, justifyContent: 'center', backgroundColor: '#E8EDF8' }}>
          <Text maxFontSizeMultiplier={1.3} style={{ color: colors.navy, fontSize: sizes.muted, fontWeight: '800' }}>Last 30 days</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.gap }}>
        {metrics.map((metric) => (
          <View key={metric.label} style={[styles.dashboardMetric, { flex: 1 }]}>
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.navy, fontSize: sizes.sectionTitle, fontWeight: '800' }}>
              {metric.value}
            </Text>
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted, lineHeight: sizes.mutedLineHeight, flex: 1 }}>
              {metric.label}
            </Text>
          </View>
        ))}
      </View>

      <View>
        <Text maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { fontSize: sizes.secondary, marginBottom: spacing.gap }]}>
          {isAdmin ? 'Daily material opens' : 'Daily learning activity'}
        </Text>
        <View
          accessible
          accessibilityLabel={`Daily ${isAdmin ? 'learning material' : 'learning'} activity and the seven-day average over the last ${analytics.periodDays} days${useIllustrativeTrend ? ', illustrative trend due to limited history' : ''}`}
          onLayout={(event: LayoutChangeEvent) => setChartWidth(event.nativeEvent.layout.width)}
          style={{ height: chartHeight, position: 'relative', overflow: 'hidden' }}
        >
          {chartWidth > 0 ? (
            <>
              {Array.from({ length: tickSteps + 1 }, (_, step) => {
                const y = plotTop + step * (plotBottom - plotTop) / tickSteps;
                const value = Math.round(maxViews * (tickSteps - step) / tickSteps);
                return (
                  <View key={`horizontal-${step}`}>
                    <View style={{ position: 'absolute', left: plotLeft, top: y, width: plotWidth, height: 1, backgroundColor: colors.border }} />
                    <Text
                      maxFontSizeMultiplier={1.3}
                      style={{ position: 'absolute', left: 0, top: y - 8, width: plotLeft - 5, color: colors.secondary, fontSize: sizes.muted, lineHeight: sizes.mutedLineHeight, textAlign: 'right' }}
                    >
                      {value}
                    </Text>
                  </View>
                );
              })}
              {chartDates.map((index) => {
                const x = plotLeft + (normalizedDaily.length > 1 ? index * plotWidth / (normalizedDaily.length - 1) : plotWidth / 2);
                return (
                  <View key={`vertical-${normalizedDaily[index]?.date ?? index}`} style={{ position: 'absolute', left: x, top: plotTop, width: 1, height: plotBottom - plotTop, backgroundColor: colors.border }} />
                );
              })}
              {lineSegments(activityPoints, colors.ink, 'activity')}
              {lineSegments(averagePoints, trendColor, 'average')}
              {activityPoints.filter((_, index) => index % 7 === 0 || index === activityPoints.length - 1).map((point, index) => (
                <View
                  key={`point-${index}`}
                  style={{
                    position: 'absolute',
                    left: point.x - 3,
                    top: point.y - 3,
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: colors.ink,
                    borderWidth: 1,
                    borderColor: '#FFFFFF',
                  }}
                />
              ))}
            </>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
          {chartDates.map((index) => {
            const day = normalizedDaily[index];
            return (
              <Text key={day?.date ?? index} maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>
                {day ? formatDay(day.date) : 'Today'}
              </Text>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.section, marginTop: spacing.gap }}>
          {[
            { color: colors.ink, label: useIllustrativeTrend ? 'Illustrative trend' : isAdmin ? 'Daily opens' : 'Daily learning activity' },
            { color: trendColor, label: useIllustrativeTrend ? 'Illustrative 7-day average' : '7-day average' },
          ].map((item) => (
            <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 18, height: 3, borderRadius: 2, backgroundColor: item.color }} />
              <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.gap, marginTop: spacing.gap }}>
          <View style={[styles.dashboardMetric, { flex: 1, minWidth: 120 }]}>
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.ink, fontSize: sizes.sectionTitle, fontWeight: '800' }}>
              {normalizedDaily[normalizedDaily.length - 1]?.views || 0}
            </Text>
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>{isAdmin ? 'Daily opens' : 'Daily learning activity'}</Text>
          </View>
          <View style={[styles.dashboardMetric, { flex: 1, minWidth: 120 }]}>
            <Text maxFontSizeMultiplier={1.3} style={{ color: trendColor, fontSize: sizes.sectionTitle, fontWeight: '800' }}>
              {Math.round(latestActualAverage)}
            </Text>
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>7-day average</Text>
          </View>
        </View>
      </View>

      <GroupJoinsChart analytics={analytics} isAdmin={isAdmin} />

      <View>
        <Text maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { fontSize: sizes.secondary, marginBottom: spacing.gap }]}>
          {isAdmin ? 'Most opened materials' : 'Your most opened courses'}
        </Text>
        {topItems.length === 0 ? (
          <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>{isAdmin ? 'Open a learning resource to start building your activity trend.' : 'Open a course to populate your most-opened courses list.'}</Text>
        ) : topItems.map((material) => (
          <View key={material.title} style={{ marginBottom: spacing.gap }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.gap }}>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={{ flex: 1, color: colors.ink, fontSize: sizes.muted }}>
                {material.title}
              </Text>
              <Text maxFontSizeMultiplier={1.3} style={{ color: colors.ink, fontSize: sizes.muted, fontWeight: '700' }}>
                {material.views}
              </Text>
            </View>
            <View style={{ height: 6, marginTop: 4, overflow: 'hidden', borderRadius: 999, backgroundColor: colors.border }}>
              <View style={{ width: `${material.views * 100 / topMaterialViews}%`, height: '100%', backgroundColor: colors.blue }} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
