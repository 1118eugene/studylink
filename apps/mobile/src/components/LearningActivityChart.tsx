import { useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import { useMobileTheme } from '../theme';
import type { LearningAnalytics } from '../types/api';

type ChartPoint = { x: number; y: number };

type LearningActivityChartProps = {
  analytics: LearningAnalytics;
  isAdmin: boolean;
};

function lineSegments(points: ChartPoint[], color: string, keyPrefix: string) {
  return points.slice(1).map((point, index) => {
    const previous = points[index];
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

function StudentGroupJoinsChart({ analytics }: { analytics: LearningAnalytics }) {
  const { theme, colors, styles, sizes, spacing } = useMobileTheme();
  const [chartWidth, setChartWidth] = useState(0);
  const sourceByDate = new Map((analytics.groupDaily || []).map((day) => [day.date, day.joins]));
  const hasRecordedActivity = (analytics.groupsJoined || 0) > 0;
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
          Groups you’ve joined
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>
          {hasRecordedActivity
            ? `Daily group joins over the last ${analytics.periodDays} days`
            : 'No group activity recorded yet. Join a study group to start the trend.'}
        </Text>
      </View>
      <View
        accessible
        accessibilityLabel={`Daily group joins over the last ${analytics.periodDays} days`}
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
                    {value}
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
          { color: colors.blue, label: 'Daily joins' },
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
            {analytics.groupsJoined || 0}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>Groups joined</Text>
        </View>
        <View style={[styles.dashboardMetric, { flex: 1, minWidth: 120 }]}>
          <Text maxFontSizeMultiplier={1.3} style={{ color: colors.blue, fontSize: sizes.sectionTitle, fontWeight: '800' }}>
            {hasRecordedActivity ? Math.round(latestAverage) : '—'}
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
  const dailyActivity = isAdmin ? analytics.daily : analytics.courseDaily || [];
  const sourceByDate = new Map(dailyActivity.map((day) => [day.date, day.views]));
  const hasRecordedActivity = isAdmin ? analytics.totalViews > 0 : (analytics.courseOpens || 0) > 0;
  const topItems = isAdmin ? analytics.topMaterials : analytics.topCourses || [];
  const normalizedDaily = Array.from({ length: 30 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - (29 - index));
    const isoDate = date.toISOString().slice(0, 10);
    return { date: isoDate, views: sourceByDate.get(isoDate) || 0 };
  });
  const maxViews = Math.max(1, ...normalizedDaily.map((day) => day.views));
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
  const actualPoints = normalizedDaily.map((day, index) => ({
    x: plotLeft + (normalizedDaily.length > 1 ? index * plotWidth / (normalizedDaily.length - 1) : plotWidth / 2),
    y: plotBottom - day.views * (plotBottom - plotTop) / maxViews,
  }));
  const averagePoints = normalizedDaily.map((_, index) => {
    const windowStart = Math.max(0, index - 6);
    const window = normalizedDaily.slice(windowStart, index + 1);
    const average = window.reduce((total, day) => total + day.views, 0) / window.length;
    return {
      x: plotLeft + (normalizedDaily.length > 1 ? index * plotWidth / (normalizedDaily.length - 1) : plotWidth / 2),
      y: plotBottom - average * (plotBottom - plotTop) / maxViews,
    };
  });
  const trendColor = theme === 'dark' ? '#F2A7C2' : '#F4AFC1';
  const latestAverageWindow = normalizedDaily.slice(-7);
  const latestAverage = latestAverageWindow.length
    ? latestAverageWindow.reduce((total, day) => total + day.views, 0) / latestAverageWindow.length
    : 0;
  const metrics = isAdmin
    ? [
      { label: 'Student opens', value: analytics.totalViews },
      { label: 'Active students', value: analytics.activeLearners || 0 },
      { label: 'Materials viewed', value: analytics.uniqueMaterials },
    ]
    : [
      { label: 'Course opens', value: analytics.courseOpens || 0 },
      { label: 'Active days', value: analytics.courseActiveDays || 0 },
      { label: 'Courses opened', value: analytics.uniqueCourses || 0 },
    ];

  return (
    <View style={[styles.dashboardCard, { gap: spacing.gap, marginBottom: spacing.section }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.gap }}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { marginBottom: 2 }]}>
            {isAdmin ? 'Student material activity' : 'Your course activity'}
          </Text>
          <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>
            {hasRecordedActivity
              ? `${isAdmin ? 'Learning material' : 'Course'} opens over the last ${analytics.periodDays} days`
              : isAdmin
                ? 'No learning activity recorded yet. Open a resource to start the trend.'
                : 'No course activity recorded yet. Open a course to start the trend.'}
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
          {isAdmin ? 'Daily material opens' : 'Daily course opens'}
        </Text>
        <View
          accessible
          accessibilityLabel={`Daily ${isAdmin ? 'learning material' : 'course'} opens and the seven-day average over the last ${analytics.periodDays} days`}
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
              {lineSegments(actualPoints, colors.ink, 'actual')}
              {lineSegments(averagePoints, trendColor, 'average')}
              {actualPoints.filter((_, index) => index % 7 === 0 || index === actualPoints.length - 1).map((point, index) => (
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
            { color: colors.ink, label: isAdmin ? 'Daily opens' : 'Daily course opens' },
            { color: trendColor, label: '7-day average' },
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
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>{isAdmin ? 'Daily opens' : 'Daily course opens'}</Text>
          </View>
          <View style={[styles.dashboardMetric, { flex: 1, minWidth: 120 }]}>
            <Text maxFontSizeMultiplier={1.3} style={{ color: trendColor, fontSize: sizes.sectionTitle, fontWeight: '800' }}>
              {Math.round(latestAverage)}
            </Text>
            <Text maxFontSizeMultiplier={1.3} style={{ color: colors.secondary, fontSize: sizes.muted }}>7-day average</Text>
          </View>
        </View>
      </View>

      {!isAdmin ? <StudentGroupJoinsChart analytics={analytics} /> : null}

      <View>
        <Text maxFontSizeMultiplier={1.3} style={[styles.cardTitle, { fontSize: sizes.secondary, marginBottom: spacing.gap }]}>
          {isAdmin ? 'Most opened materials' : 'Your most opened courses'}
        </Text>
        {topItems.length === 0 ? (
          <Text maxFontSizeMultiplier={1.3} style={styles.subtitle}>{isAdmin ? 'Open a learning resource to start building your activity trend.' : 'Open a course to see it in your activity list.'}</Text>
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
