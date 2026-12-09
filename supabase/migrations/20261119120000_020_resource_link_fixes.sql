UPDATE resources
SET title = CASE url
      WHEN '/assets/recursion.pdf' THEN 'Recursion in Computer Science'
      WHEN '/assets/trees.pptx' THEN 'Binary Search Tree Visualization'
      WHEN 'https://example.com/sprint-checklist' THEN 'Sprint Planning Guide'
      WHEN 'https://example.com/case-analysis-template' THEN 'Business Case Analysis Template'
      WHEN 'https://example.com/studylink/apt3065-checklist' THEN 'Sprint Retrospective Guide'
      WHEN 'https://example.com/studylink/sample/apt3060-notes.txt' THEN 'Recursion in Computer Science'
      WHEN 'https://example.com/studylink/sample/apt3060-reading.pdf' THEN 'Binary Search Tree Visualization'
      WHEN 'https://example.com/studylink/sample/apt3060-podcast.mp3' THEN 'Sprint Planning Guide'
      WHEN 'https://example.com/studylink/sample/apt3060-mcqs' THEN 'Sprint Retrospective Guide'
      WHEN 'https://example.com/studylink/sample/apt3060-past-paper.pdf' THEN 'Business Case Analysis Template'
    END,
    resource_type = CASE url
      WHEN '/assets/recursion.pdf' THEN 'article'
      WHEN '/assets/trees.pptx' THEN 'interactive guide'
      WHEN 'https://example.com/sprint-checklist' THEN 'guide'
      WHEN 'https://example.com/case-analysis-template' THEN 'template'
      WHEN 'https://example.com/studylink/apt3065-checklist' THEN 'guide'
      WHEN 'https://example.com/studylink/sample/apt3060-notes.txt' THEN 'article'
      WHEN 'https://example.com/studylink/sample/apt3060-reading.pdf' THEN 'interactive guide'
      WHEN 'https://example.com/studylink/sample/apt3060-podcast.mp3' THEN 'guide'
      WHEN 'https://example.com/studylink/sample/apt3060-mcqs' THEN 'guide'
      WHEN 'https://example.com/studylink/sample/apt3060-past-paper.pdf' THEN 'template'
    END,
    url = CASE url
      WHEN '/assets/recursion.pdf' THEN 'https://en.wikipedia.org/wiki/Recursion_(computer_science)'
      WHEN '/assets/trees.pptx' THEN 'https://www.cs.usfca.edu/~galles/visualization/BST.html'
      WHEN 'https://example.com/sprint-checklist' THEN 'https://www.atlassian.com/agile/scrum/sprint-planning'
      WHEN 'https://example.com/case-analysis-template' THEN 'https://www.projectmanager.com/templates/business-case-template'
      WHEN 'https://example.com/studylink/apt3065-checklist' THEN 'https://www.atlassian.com/agile/scrum/retrospectives'
      WHEN 'https://example.com/studylink/sample/apt3060-notes.txt' THEN 'https://en.wikipedia.org/wiki/Recursion_(computer_science)'
      WHEN 'https://example.com/studylink/sample/apt3060-reading.pdf' THEN 'https://www.cs.usfca.edu/~galles/visualization/BST.html'
      WHEN 'https://example.com/studylink/sample/apt3060-podcast.mp3' THEN 'https://www.atlassian.com/agile/scrum/sprint-planning'
      WHEN 'https://example.com/studylink/sample/apt3060-mcqs' THEN 'https://www.atlassian.com/agile/scrum/retrospectives'
      WHEN 'https://example.com/studylink/sample/apt3060-past-paper.pdf' THEN 'https://www.projectmanager.com/templates/business-case-template'
    END,
    description = CASE url
      WHEN '/assets/recursion.pdf' THEN 'Overview of recursion in computer science.'
      WHEN '/assets/trees.pptx' THEN 'Interactive visualization of binary search tree operations.'
      WHEN 'https://example.com/sprint-checklist' THEN 'Guide to preparing and running an effective sprint planning session.'
      WHEN 'https://example.com/case-analysis-template' THEN 'Reusable structure for business case presentations and group discussions.'
      WHEN 'https://example.com/studylink/apt3065-checklist' THEN 'Guide to reflecting on sprint outcomes and identifying improvements.'
      WHEN 'https://example.com/studylink/sample/apt3060-notes.txt' THEN 'Overview of recursion in computer science.'
      WHEN 'https://example.com/studylink/sample/apt3060-reading.pdf' THEN 'Interactive visualization of binary search tree operations.'
      WHEN 'https://example.com/studylink/sample/apt3060-podcast.mp3' THEN 'Guide to preparing and running an effective sprint planning session.'
      WHEN 'https://example.com/studylink/sample/apt3060-mcqs' THEN 'Guide to reflecting on sprint outcomes and identifying improvements.'
      WHEN 'https://example.com/studylink/sample/apt3060-past-paper.pdf' THEN 'Reusable structure for business case presentations and group discussions.'
    END
WHERE url IN (
  '/assets/recursion.pdf',
  '/assets/trees.pptx',
  'https://example.com/sprint-checklist',
  'https://example.com/case-analysis-template',
  'https://example.com/studylink/apt3065-checklist',
  'https://example.com/studylink/sample/apt3060-notes.txt',
  'https://example.com/studylink/sample/apt3060-reading.pdf',
  'https://example.com/studylink/sample/apt3060-podcast.mp3',
  'https://example.com/studylink/sample/apt3060-mcqs',
  'https://example.com/studylink/sample/apt3060-past-paper.pdf'
);

UPDATE course_resources
SET title = CASE url
      WHEN 'https://example.com/studylink/sample/apt3060-notes.txt' THEN 'Recursion in Computer Science'
      WHEN 'https://example.com/studylink/sample/apt3060-reading.pdf' THEN 'Binary Search Tree Visualization'
      WHEN 'https://example.com/studylink/sample/apt3060-podcast.mp3' THEN 'Sprint Planning Guide'
      WHEN 'https://example.com/studylink/sample/apt3060-mcqs' THEN 'Sprint Retrospective Guide'
      WHEN 'https://example.com/studylink/sample/apt3060-past-paper.pdf' THEN 'Business Case Analysis Template'
    END,
    resource_type = CASE url
      WHEN 'https://example.com/studylink/sample/apt3060-notes.txt' THEN 'article'
      WHEN 'https://example.com/studylink/sample/apt3060-reading.pdf' THEN 'interactive guide'
      WHEN 'https://example.com/studylink/sample/apt3060-podcast.mp3' THEN 'guide'
      WHEN 'https://example.com/studylink/sample/apt3060-mcqs' THEN 'guide'
      WHEN 'https://example.com/studylink/sample/apt3060-past-paper.pdf' THEN 'template'
    END,
    url = CASE url
      WHEN 'https://example.com/studylink/sample/apt3060-notes.txt' THEN 'https://en.wikipedia.org/wiki/Recursion_(computer_science)'
      WHEN 'https://example.com/studylink/sample/apt3060-reading.pdf' THEN 'https://www.cs.usfca.edu/~galles/visualization/BST.html'
      WHEN 'https://example.com/studylink/sample/apt3060-podcast.mp3' THEN 'https://www.atlassian.com/agile/scrum/sprint-planning'
      WHEN 'https://example.com/studylink/sample/apt3060-mcqs' THEN 'https://www.atlassian.com/agile/scrum/retrospectives'
      WHEN 'https://example.com/studylink/sample/apt3060-past-paper.pdf' THEN 'https://www.projectmanager.com/templates/business-case-template'
    END,
    source_note = 'SAMPLE DATA for demonstration only; verify relevance to the course before assigning.'
WHERE url IN (
  'https://example.com/studylink/sample/apt3060-notes.txt',
  'https://example.com/studylink/sample/apt3060-reading.pdf',
  'https://example.com/studylink/sample/apt3060-podcast.mp3',
  'https://example.com/studylink/sample/apt3060-mcqs',
  'https://example.com/studylink/sample/apt3060-past-paper.pdf'
);
