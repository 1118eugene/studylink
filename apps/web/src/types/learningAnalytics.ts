export type LearningAnalytics = {
  periodDays: number;
  totalViews: number;
  activeDays: number;
  uniqueMaterials: number;
  courseOpens?: number;
  courseActiveDays?: number;
  uniqueCourses?: number;
  activeLearners?: number;
  daily: Array<{ date: string; views: number }>;
  courseDaily?: Array<{ date: string; views: number }>;
  topMaterials: Array<{ title: string; views: number }>;
  topCourses?: Array<{ title: string; views: number }>;
};
