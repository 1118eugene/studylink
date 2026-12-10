import type { LearningAnalytics } from '../types/learningAnalytics';
import { LearningActivityPanelView } from './LearningActivityPanelView';

export function AdminLearningActivityPanel({ analytics }: { analytics: LearningAnalytics }) {
  return (
    <LearningActivityPanelView
      analytics={analytics}
      dailyActivity={analytics.daily}
      totalActivity={analytics.totalViews}
      title="Student material activity"
      activityLabel="student material opens"
      activityHeading="Daily material opens"
      topHeading="Most opened materials"
      emptyTopText="Open a learning resource to start building the activity trend."
      fullHistoryDescription={`Learning material opens over the last ${analytics.periodDays} days`}
      metrics={[
        { value: analytics.totalViews, label: 'Student opens' },
        { value: analytics.activeLearners || 0, label: 'Active students' },
        { value: analytics.uniqueMaterials, label: 'Materials viewed' },
      ]}
      topItems={analytics.topMaterials}
    />
  );
}
