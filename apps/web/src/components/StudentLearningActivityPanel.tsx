import type { LearningAnalytics } from '../types/learningAnalytics';
import { LearningActivityPanelView } from './LearningActivityPanelView';

export function StudentLearningActivityPanel({ analytics }: { analytics: LearningAnalytics }) {
  const courseViewsByDate = new Map((analytics.courseDaily || []).map((day) => [day.date, day.views]));
  const dailyActivity = analytics.daily.map((day) => ({
    ...day,
    views: day.views + (courseViewsByDate.get(day.date) || 0),
  }));
  const totalActivity = analytics.totalViews + (analytics.courseOpens || 0);

  return (
    <LearningActivityPanelView
      analytics={analytics}
      dailyActivity={dailyActivity}
      totalActivity={totalActivity}
      title="Your learning activity"
      activityLabel="learning activity"
      activityHeading="Daily learning activity"
      topHeading="Your most opened courses"
      emptyTopText="Open a course to populate your most-opened courses list."
      fullHistoryDescription={`Course and resource opens over the last ${analytics.periodDays} days`}
      metrics={[
        { value: totalActivity, label: 'Learning events' },
        { value: dailyActivity.filter((day) => day.views > 0).length, label: 'Active days' },
        { value: analytics.uniqueCourses || 0, label: 'Courses opened' },
      ]}
      topItems={analytics.topCourses || []}
    />
  );
}
