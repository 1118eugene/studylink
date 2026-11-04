import { buildCourseStarterMaterials } from '@studylink/shared';

export type CatalogResourceType =
  | 'Note'
  | 'PDF'
  | 'Podcast'
  | 'Video'
  | 'MCQ'
  | 'Past Paper'
  | 'Guide';

export type CatalogResource = {
  id: string;
  courseCode: string;
  title: string;
  type: CatalogResourceType;
  description: string;
  audience: string;
  usageNotes: string;
  duration?: string;
  url: string;
  fallbackUrl?: string;
  isStarterMaterial?: boolean;
};

export type CatalogCourse = {
  id: number;
  code: string;
  title: string;
  category: string;
  school: string;
  program: string;
  description: string;
  level: string;
  deliveryMode: string;
  image: string;
  supportFocus: string;
  topics: string[];
  objectives: string[];
  aiPrompts: string[];
  resources: CatalogResource[];
};

export type StudyLinkAiResponse = {
  headline: string;
  explanation: string;
  nextSteps: string[];
  focusAreas: string[];
  studyTips: string[];
  recommendedResources: CatalogResource[];
  peerAdvice: string;
  externalLinks?: Array<{ label: string; url: string }>;
};

type CourseSeed = Omit<CatalogCourse, 'resources'> & {
  noteTopics: string[];
  pdfTitles: string[];
  podcastTopics: string[];
  videoTopics: string[];
  mcqTopics: string[];
  paperTopics: string[];
};

const ENROLLMENT_STORAGE_KEY = 'studylink_supplemental_course_enrollments_v1';

function escapeHtml(value: string) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildDataUrl(title: string, bodyHtml: string) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 2rem; }
  .page { max-width: 900px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 1rem; box-shadow: 0 20px 60px rgba(15, 23, 42, 0.08); padding: 2.5rem; }
  h1 { margin: 0 0 1.25rem; font-size: 2.2rem; letter-spacing: -0.03em; }
  h2 { margin: 2rem 0 1rem; font-size: 1.25rem; color: #1e293b; }
  p { margin: 0 0 1rem; color: #334155; line-height: 1.7; }
  ul, ol { margin: 0 0 1rem 1.5rem; color: #334155; }
  li { margin: 0.5rem 0; }
  .section { margin-bottom: 1.75rem; }
  .section-title { display: inline-flex; align-items: center; gap: 0.5rem; font-weight: 700; color: #0f172a; }
  .note-box, .pdf-box, .media-box, .question-box, .answer-box { background: #f1f5f9; border-radius: 0.85rem; padding: 1rem 1.25rem; margin: 1rem 0; }
  .question-box strong, .answer-box strong { display: block; margin-bottom: 0.75rem; }
  .resource-footer { border-top: 1px solid #e2e8f0; padding-top: 1rem; color: #475569; font-size: 0.95rem; }
  .definition-list dt { font-weight: 700; margin-top: 1rem; }
  .definition-list dd { margin: 0 0 0.75rem 1.5rem; }
</style>
</head>
<body>
  <div class="page">
    <h1>${escapeHtml(title)}</h1>
    ${bodyHtml}
  </div>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

function buildYoutubeSearchUrl(query: string) {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

function buildPodcastSearchUrl(query: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(`${query} podcast`)}`;
}

function buildGoogleSearchUrl(query: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

function buildPdfSearchUrl(query: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(query + ' filetype:pdf')}`;
}

function buildNotesSearchUrl(query: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(query + ' notes')}`;
}

function buildScholarSearchUrl(query: string) {
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(query)}`;
}

function buildMcqSearchUrl(query: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(query + ' MCQ questions')}`;
}

function buildPaperSearchUrl(query: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(query + ' past paper')}`;
}

function buildSection(title: string, contentHtml: string) {
  return `<section class="section"><h2 class="section-title">${escapeHtml(title)}</h2>${contentHtml}</section>`;
}

function buildParagraph(text: string) {
  return `<p>${escapeHtml(text)}</p>`;
}

function buildList(items: string[]) {
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

function buildDefinitionList(items: Array<[string, string]>) {
  return `<dl class="definition-list">${items.map(([term, definition]) => `<dt>${escapeHtml(term)}</dt><dd>${escapeHtml(definition)}</dd>`).join('')}</dl>`;
}

function buildQuestionBlock(question: string, choices: string[]) {
  return `<div class="question-box"><strong>${escapeHtml(question)}</strong><ol type="A">${choices.map((choice) => `<li>${escapeHtml(choice)}</li>`).join('')}</ol></div>`;
}

function buildMcqQuestionBlock(question: string, choices: string[], correctIndex: number, explanation: string) {
  const correctLabel = String.fromCharCode(65 + correctIndex);
  return `<div class="question-box"><strong>${escapeHtml(question)}</strong><ol type="A">${choices.map((choice) => `<li>${escapeHtml(choice)}</li>`).join('')}</ol><div class="answer-box"><strong>Correct answer: ${escapeHtml(correctLabel)}</strong><p>${escapeHtml(choices[correctIndex])}</p><strong>Why this is best</strong><p>${escapeHtml(explanation)}</p></div></div>`;
}

function buildAnswerBlock(answerText: string) {
  return `<div class="answer-box"><strong>Answer</strong><p>${escapeHtml(answerText)}</p></div>`;
}

function buildFooter(text: string) {
  return `<div class="resource-footer">${escapeHtml(text)}</div>`;
}

function buildNoteContent(seed: CourseSeed, topic: string) {
  return buildDataUrl(`${seed.code} Study Note: ${topic}`,
    buildSection('Overview', buildParagraph(`This note is organised into a clear topic roadmap with related subtopics and detailed explanations. It explains ${topic.toLowerCase()} as a concept, shows how it appears in ${seed.title}, and gives students the structure they need for confident answers.`)) +
    buildSection('Why this topic matters', buildParagraph(`In ${seed.title}, ${topic.toLowerCase()} appears in lectures, assignments, and exam questions. This section explains why it is central to understanding the course and how it supports decision-making in practical tasks.`)) +
    buildSection('Topic roadmap', buildList([
      `Subtopic 1: Core definition and purpose of ${topic.toLowerCase()}.`,
      `Subtopic 2: Practical applications and examples in ${seed.title}.`,
      `Subtopic 3: Common pitfalls, comparisons, and evaluation advice.`,
    ])) +
    buildSection(`Subtopic 1: Definition and concept`, buildParagraph(`${topic.toLowerCase()} is best understood as a specific idea or method that solves part of the course problem. In this subtopic, we clarify its meaning, how it differs from related concepts, and the precise terms examiners want to see.`)) +
    buildSection(`Subtopic 2: Practical application`, buildParagraph(`This subtopic shows how to apply ${topic.toLowerCase()} in ${seed.title}. It explains a typical scenario, the steps required, and the reasoning behind each step so students can write a well-supported answer.`)) +
    buildSection('Application steps', `<div class="note-box">${escapeHtml(`Use these stages when applying the topic:`)}<br/><br/>${escapeHtml(`1. Identify the problem requirement.
2. Select the relevant part of the topic.
3. Explain how it solves the task.
4. Provide a short example or illustration.
5. Evaluate why the choice is appropriate.`).replace(/\n/g, '<br/>')}</div>`) +
    buildSection(`Subtopic 3: Common pitfalls and comparison`, buildParagraph(`Students often confuse ${topic.toLowerCase()} with similar ideas or stop at a definition. This section explains the common mistakes, how to compare it with related topics, and what to include to make the answer stronger.`)) +
    buildSection('Comparison checklist', buildList([
      `Describe what ${topic.toLowerCase()} is not, as well as what it is.`,
      'Link it to a related course concept and explain the difference.',
      'Show why the chosen approach is better in this situation.',
    ])) +
    buildSection('Worked example', buildParagraph(`Example: A student is asked to use ${topic.toLowerCase()} in a practical task. The response below shows the structure of a strong answer and the exact reasoning needed.`)) +
    buildSection('Example walkthrough', `<div class="note-box">${escapeHtml(`Example walkthrough:`)}<br/><br/>${escapeHtml(`1. Start with a sentence defining the topic.
2. Describe the context of the task.
3. Explain the selected method and why it applies.
4. Show one example or outcome.
5. Add a short evaluation or conclusion.`).replace(/\n/g, '<br/>')}</div>`) +
    buildSection('Detailed explanation', buildParagraph(`A complete answer should explain each subtopic clearly. This means defining the concept, applying it in a scenario, comparing it with alternatives, and evaluating the result so the examiner understands the reasoning.`)) +
    buildSection('Study checklist', buildList([
      'Write the definition in your own words.',
      'Add at least one practical example.',
      'Compare it to a related idea to avoid mix-ups.',
      'Include one short statement of why this approach works.',
    ])) +
    buildSection('Revision prompts', buildList([
      `What are the three key points you should remember about ${topic.toLowerCase()}?`,
      'Which example best shows the topic in action?',
      'Where does this topic fit in the course structure and why?',
    ])) +
    buildFooter(`This note is structured to teach ${topic.toLowerCase()} through topic, subtopic, application, and explanation so students learn the concept thoroughly.`),
  );
}

function buildPdfContent(seed: CourseSeed, title: string) {
  return buildDataUrl(`${seed.code} PDF Guide: ${title}`,
    buildSection('How to use this guide', buildParagraph(`This StudyLink-generated worksheet helps you organize your study of ${title} in ${seed.title}. It is not a researched or official course document; use your approved readings and lecture materials for definitions and facts.`)) +
    buildSection('Check the course outcomes', buildList(seed.objectives.map((objective) => `Connect your work on ${title} to this outcome: ${objective}`))) +
    buildSection('Build your own evidence-based notes', buildList([
      `Copy the course definition of ${title} from an approved source and record the source.`,
      'List the key steps, rules, evidence, or assumptions taught in class.',
      'Add an example from a lecture, textbook, lab, or assignment and explain each step.',
      'Write down what the example does not cover or where the method may not apply.',
    ])) +
    buildSection('Core definitions', buildDefinitionList([
      [`${seed.code} concept`, `A clear description of the topic and how it functions within the course.`],
      ['Practical application', 'How and where this topic is used in assignments, projects, or exam questions.'],
      ['Evaluation criteria', 'The elements lecturers look for in a strong answer.'],
    ])) +
    buildSection('Application example', `<div class="pdf-box">${escapeHtml(`Application example: This section walks through a real course-style problem step by step, showing how to use the topic effectively.`)}<br/><br/>${escapeHtml(`Scenario: A student must solve or evaluate a task related to ${title.toLowerCase()}. The answer should define the concept, show how it applies, and explain why it is correct.`).replace(/\n/g, '<br/>')}</div>`) +
    buildSection('Reasoning checklist', buildParagraph('A practice answer should make its reasoning visible: state the relevant idea, support it with course evidence, apply it to the task, and check the result against the question.')) +
    buildSection('Comparison with related topics', buildList([
      `Why ${title.toLowerCase()} is different from similar course topics.`,
      'When to use this topic instead of another one.',
      'How to avoid mixing up concepts in exam answers.',
    ])) +
    buildSection('Revision strategy', buildList([
      'Read the summary and write the main terms in your own words.',
      'Rewrite the application example from memory.',
      'Use the comparison section to test your concept distinctions.',
      'Practice one sample question using the guide.',
    ])) +
    buildFooter('Generated StudyLink worksheet. It contains study prompts, not verified subject content, a PDF file, or an official answer reference.'),
  );
}

function buildPodcastContent(seed: CourseSeed, topic: string) {
  return buildDataUrl(`${seed.code} Podcast Notes: ${topic}`,
    buildSection('Text revision script', buildParagraph(`This is a StudyLink-generated read-aloud script for reviewing ${topic.toLowerCase()} in ${seed.title}; it is not an audio recording or researched lecture.`)) +
    buildSection('Main points', buildList([
      `What ${topic.toLowerCase()} means and why it is important in ${seed.title}.`,
      'The strongest example that helps make the concept memorable.',
      'A clear study tip to apply it during revision.',
    ])) +
    buildSection('Detailed explanation', `<div class="media-box">${escapeHtml(`Detailed explanation: Write this as if the student is listening to a tutor explain the topic step by step.`)}<br/><br/>${escapeHtml(`1. Introduce the topic simply.
2. Explain how it connects to the course.
3. Show one strong example.
4. Highlight the most important takeaway.`).replace(/\n/g, '<br/>')}</div>`) +
    buildSection('Reflection prompts', buildList([
      'What is the one sentence summary you would use for this topic?',
      'How does it apply to the next assignment or exam?',
      'What action should you take after listening to this resource?',
    ])) +
    buildFooter('Generated text study aid only. Check subject explanations against official course materials.'),
  );
}

function buildVideoContent(seed: CourseSeed, topic: string) {
  return buildDataUrl(`${seed.code} Video Companion: ${topic}`,
    buildSection('Visual study activity', buildParagraph(`Use this storyboard to make your own diagram while studying ${topic.toLowerCase()}. It is a text activity, not a video lesson or a source of verified subject facts.`)) +
    buildSection('Storyboard checklist', buildList([
      `Write the course definition of ${topic.toLowerCase()} and cite the source.`,
      'Draw the process, structure, or relationships as taught in class.',
      'Annotate one course example and label each reasoning step.',
      'Add a common error only after checking it against course feedback or readings.',
    ])) +
    buildSection('Video walkthrough', `<div class="media-box">${escapeHtml(`Video walkthrough: This section describes the flow of a typical explanatory video, including what students should pause on and what to summarise.`)}<br/><br/>${escapeHtml(`1. Start with the topic definition.
2. Show a concrete example.
3. Highlight the key decision points.
4. Summarise the evidence and conclusion.`).replace(/\n/g, '<br/>')}</div>`) +
    buildSection('Study actions', buildList([
      'Pause after each major point and write a one-sentence summary.',
      'Draw the concept or process diagram discussed in the video.',
      'Note one application example and one caution or limitation.',
    ])) +
    buildFooter('Generated visual organizer. Check the underlying concepts against official course materials.'),
  );
}

function buildMcqContent(seed: CourseSeed, topic: string) {
  return buildDataUrl(`${seed.code} Practice Check: ${topic}`,
    buildSection('Before you begin', buildParagraph(`This short check tests your study process for ${topic.toLowerCase()}, not subject facts. For a real knowledge quiz, use approved course questions or ask your lecturer for practice items.`)) +
    buildMcqQuestionBlock(`Where should you verify the meaning and requirements of ${topic.toLowerCase()}?`, [
      'The official course outline, lecture notes, or assigned reading.',
      'An unattributed search result.',
      'A generated study prompt alone.',
      'A classmate’s memory without checking a source.',
    ], 0, 'Course-approved materials are the authority for the course definition and assessment expectations.') +
    buildMcqQuestionBlock(`What is a useful first step when revising ${topic.toLowerCase()}?`, [
      'Try to explain the idea from memory, then check it against the course source.',
      'Reread without testing recall.',
      'Memorize a generated answer without checking it.',
      'Skip any part that feels difficult.',
    ], 0, 'Retrieval followed by checking helps expose gaps while keeping the approved source as the reference.') +
    buildMcqQuestionBlock(`How can you practise applying ${topic.toLowerCase()}?`, [
      'Complete a course or textbook example and explain each step.',
      'Copy an answer without explaining it.',
      'Choose an unrelated example.',
      'Assume a correct result without checking the reasoning.',
    ], 0, 'A relevant example with visible reasoning lets you check both application and understanding.') +
    buildMcqQuestionBlock(`If an online resource disagrees with your course materials about ${topic.toLowerCase()}, what should you do?`, [
      'Check the source, course context, and lecturer guidance before relying on it.',
      'Assume the online result is always correct.',
      'Use whichever answer is shorter.',
      'Ignore the difference.',
    ], 0, 'External search results are not automatically vetted or aligned to your course.') +
    buildSection('Subject knowledge self-check', buildList([
      `Write the course-approved definition of ${topic} and record its source.`,
      `Create one question about ${topic} that requires explanation or application, then answer it using class material.`,
      'Ask a lecturer or study group to review any answer you cannot verify.',
    ])) +
    buildFooter('StudyLink-generated study-skills check, not an official subject quiz or assessment.'),
  );
}

function buildPaperContent(seed: CourseSeed, topic: string) {
  return buildDataUrl(`${seed.code} Practice Prompts: ${topic}`,
    buildSection('Practice prompts', buildParagraph(`These StudyLink-generated prompts are not past-paper questions. Use them to practise structuring an answer about ${topic.toLowerCase()}, then verify subject details with your course materials.`)) +
    buildSection('Subtopic roadmap', buildList([
      `Subtopic A: What ${topic.toLowerCase()} means in ${seed.title}.`,
      `Subtopic B: How to apply it in a practical task.`,
      `Subtopic C: How to compare it with alternatives and evaluate the result.`,
    ])) +
    buildSection('Subtopic A: Concept definition', buildParagraph(`Begin by defining ${topic.toLowerCase()} clearly and connecting it to the course objective. Explain the key terms, why this concept matters, and what it enables the student to do in the task.`)) +
    buildSection('Subtopic B: Practical application', buildParagraph(`Next, show how the topic is used in a real scenario. Describe the steps involved, the expected outcome, and how this approach addresses the problem effectively.`)) +
    buildSection('Subtopic C: Comparison and evaluation', buildParagraph(`Finish with a short comparison or evaluation. Explain how this topic is stronger than or different from a related idea, and mention any limitations or conditions for success.`)) +
    buildSection('Question one', buildParagraph(`Explain the role of ${topic.toLowerCase()} in a practical ${seed.title} scenario and provide a concrete example. Your answer should cover the concept, the application, and a short evaluation.`)) +
    buildSection('Question two', buildParagraph(`Compare two practical approaches to solving a problem that involves ${topic.toLowerCase()}. Describe when each approach is appropriate and how they differ in terms of outcome or ease of use.`)) +
    buildSection('Answer structure', buildList([
      'Introduction: define the topic and set the context.',
      'Body part 1: explain the main concept clearly.',
      'Body part 2: give a practical example or step-by-step application.',
      'Body part 3: compare alternatives and evaluate the chosen method.',
      'Conclusion: summarise the answer and link back to the question.',
    ])) +
    buildSection('Example guidance', buildParagraph(`Use this structure for both questions. For Question one, focus on the concept, example, and why it solves the task. For Question two, compare two methods and explain which is more suitable under which conditions.`)) +
    buildSection('Exam tips', buildList([
      'Use clear subheadings in your mind as you plan the answer.',
      'Keep each paragraph focused on one idea or subtopic.',
      'Include one real or course-related example for each main point.',
      'Write a short conclusion that restates the best choice and why it works.',
    ])) +
    buildFooter('Generated practice aid only; no official question, answer key, or marking scheme is provided.'),
  );
}

function buildGuideContent(seed: CourseSeed) {
  return buildDataUrl(`${seed.code} Group Support Guide`,
    buildSection('Study workflow', buildParagraph(`Use this guide to organize study for ${seed.title}. Start with approved course materials, then use StudyLink prompts to practise recall and application.`)) +
    buildSection('Resource sequence', buildList([
      'Start with notes to understand the core theory.',
      'Use PDFs for structured summaries and examples.',
      'Use audio or video search results as optional supplements; check the source and course fit.',
      'Practice with MCQs and past paper questions.',
    ])) +
    buildSection('Group tactic', buildParagraph(`In group study, share your summaries, compare answers, and discuss the reasoning behind each approach. This helps turn individual understanding into a shared, problem-solving outcome.`)) +
    buildSection('Key outcome', buildList([
      'A deep understanding of the topic.',
      'A shared example everyone can explain.',
      'A list of follow-up questions for StudyLink AI.',
    ])) +
    buildFooter(`This guide is designed to make the platform feel like a full solution system for ${seed.code}.`),
  );
}

function buildCourseLearningPathway(seed: CourseSeed): CatalogResource {
  const topicSections = seed.topics.map((topic, index) => buildSection(
    `${index + 1}. ${topic}`,
    buildParagraph(`Use the official lecture or reading for ${topic} as your source. The activities below help you check understanding; they do not replace course instruction.`)
      + buildList([
        `Recall: explain ${topic} in your own words before looking at your notes.`,
        'Connect: name the course outcome this topic supports and link it to a previous topic.',
        'Apply: complete a lecturer-provided or textbook example and show the reasoning at each step.',
        'Check: compare your explanation and result with the official source; write down one unresolved question.',
      ]),
  )).join('');
  const body = buildSection('Course outcomes', buildParagraph('Use your lecturer’s outline to confirm the assessed outcomes. This catalog lists the following goals:') + buildList(seed.objectives))
    + buildSection('Suggested learning sequence', buildParagraph(`Work through the topics in this order: ${seed.topics.join(' → ')}. For each topic, study the approved materials, retrieve the main idea from memory, practise an example, and check your work.`))
    + topicSections
    + buildSection('Weekly practice rhythm', buildList([
      'Before class: preview the next topic and write one question you want answered.',
      'After class: summarize the main idea from memory and check it against your notes.',
      'During the week: complete one course example without looking at the worked solution, then correct it.',
      'End of week: mix questions from at least two topics and record gaps to discuss with a tutor or group.',
    ]))
    + buildSection('Self-check before an assessment', buildList([
      ...seed.objectives.map((objective) => `Can you demonstrate this outcome: ${objective}?`),
      'Can you explain why a method or interpretation is appropriate, not just name it?',
      'Can you support your answer with a relevant example from the course?',
      'Have you checked terminology, formulas, and assessment expectations against official course materials?',
    ]))
    + buildFooter('StudyLink-generated learning pathway based on the course catalog topics and objectives. It is a study aid, not an official syllabus, lecture note, answer key, or past paper.');

  return {
    id: `${seed.code}-learning-pathway`,
    courseCode: seed.code,
    title: `${seed.code}: Topic-by-topic learning pathway`,
    type: 'Guide',
    description: 'A practical route through the listed course topics with active-recall, application, and self-check activities.',
    audience: 'All students · generated study aid',
    usageNotes: 'Use alongside approved course materials; check all outcomes and assessment requirements with your lecturer.',
    url: buildDataUrl(`${seed.code} Topic-by-topic learning pathway`, body),
    isStarterMaterial: true,
  };
}

const podcastLinkOverrides: Record<string, string> = {
};

const videoLinkOverrides: Record<string, string> = {
  'ACC210|Ledger posting walkthrough': 'https://www.youtube.com/shorts/gopqOQnHzAY',
  'ACC210|Statement preparation visual guide': 'https://www.youtube.com/shorts/tIzBVa8zqto',
};

const noteLinkOverrides: Record<string, string> = {
  // Add exact note URLs here if you want to pin them for a course.
};

const pdfLinkOverrides: Record<string, string> = {
  // If you have exact PDF resources, add them here.
};

const paperLinkOverrides: Record<string, string> = {
  // Add exact past paper URLs here if needed.
};

const mcqLinkOverrides: Record<string, string> = {
  // Add exact MCQ links here if needed.
};

// Podcast overrides (search-friendly fallbacks)
// Add curated podcast links here if available.

function createResources(seed: CourseSeed): CatalogResource[] {
  const noteResources = seed.noteTopics.map((topic, index) => {
    const overrideKey = `${seed.code}|${topic}`;
    const externalUrl = noteLinkOverrides[overrideKey] ?? buildNotesSearchUrl(`${seed.title} ${topic}`);
    const inApp = buildNoteContent(seed, topic);

    return {
      id: `${seed.code}-note-${index + 1}`,
      courseCode: seed.code,
      title: `${seed.code} Note ${index + 1}: ${topic}`,
      type: 'Note' as const,
      description: `Structured study notes for ${topic} in ${seed.title}.`,
      audience: `${seed.program} learners`,
      usageNotes: 'The external link opens search results, not a vetted course document. Use the in-app guide as a study aid and verify against class materials.',
      url: externalUrl,
      fallbackUrl: inApp,
    };
  });

  const pdfResources = seed.pdfTitles.map((title, index) => {
    const overrideKey = `${seed.code}|${title}`;
    const externalUrl = pdfLinkOverrides[overrideKey] ?? buildPdfSearchUrl(`${seed.title} ${title}`);
    const inApp = buildPdfContent(seed, title);

    return {
      id: `${seed.code}-pdf-${index + 1}`,
      courseCode: seed.code,
      title: `${seed.code} PDF ${index + 1}: ${title}`,
      type: 'PDF' as const,
      description: `Search for supplemental material related to ${title} in ${seed.title}; review the source before relying on it.`,
      audience: 'All enrolled students',
      usageNotes: 'The external link opens search results, not an approved course PDF. The in-app guide is generated and should be checked against class materials.',
      url: externalUrl,
      fallbackUrl: inApp,
    };
  });

  const podcastResources = seed.podcastTopics.map((topic, index) => {
    const overrideKey = `${seed.code}|${topic}`;
    const externalUrl = podcastLinkOverrides[overrideKey] ?? buildPodcastSearchUrl(`${seed.title} ${topic}`);
    const inApp = buildPodcastContent(seed, topic);

    return {
      id: `${seed.code}-podcast-${index + 1}`,
      courseCode: seed.code,
      title: `${seed.code} Audio search ${index + 1}: ${topic}`,
      type: 'Podcast' as const,
      description: `Search for supplemental audio about ${topic.toLowerCase()}; the in-app companion is a text script, not a recording.`,
      audience: 'Students revising beyond class hours',
      usageNotes: 'The external link opens search results, not a vetted podcast. The in-app companion is a generated text revision script.',
      duration: '12-18 min',
      url: externalUrl,
      fallbackUrl: inApp,
    };
  });

  const videoResources = seed.videoTopics.map((topic, index) => {
    const overrideKey = `${seed.code}|${topic}`;
    const externalUrl = videoLinkOverrides[overrideKey] ?? buildYoutubeSearchUrl(`${seed.title} ${topic}`);
    const inApp = buildVideoContent(seed, topic);

    return {
      id: `${seed.code}-video-${index + 1}`,
      courseCode: seed.code,
      title: `${seed.code} Video search ${index + 1}: ${topic}`,
      type: 'Video' as const,
      description: `Search for supplemental videos about ${topic.toLowerCase()}; the in-app companion is a text walkthrough.`,
      audience: 'Visual learners',
      usageNotes: 'The external link opens video search results, not a vetted lesson. Check the creator and compare the content with your syllabus.',
      duration: '8-14 min',
      url: externalUrl,
      fallbackUrl: inApp,
    };
  });

  const mcqResources = seed.mcqTopics.map((topic, index) => {
    const overrideKey = `${seed.code}|${topic}`;
    const externalUrl = mcqLinkOverrides[overrideKey] ?? buildMcqSearchUrl(`${seed.title} ${topic}`);
    const inApp = buildMcqContent(seed, topic);

    return {
      id: `${seed.code}-mcq-${index + 1}`,
      courseCode: seed.code,
      title: `${seed.code} Study-method Practice Check ${index + 1}: ${topic}`,
      type: 'MCQ' as const,
      description: `Practice questions for ${topic.toLowerCase()} in ${seed.title}.`,
      audience: 'Students preparing for exams',
      usageNotes: 'The external link opens search results. The in-app questions are generated practice prompts, not official assessment questions.',
      url: externalUrl,
      fallbackUrl: inApp,
    };
  });

  const paperResources = seed.paperTopics.map((topic, index) => {
    const overrideKey = `${seed.code}|${topic}`;
    const externalUrl = paperLinkOverrides[overrideKey] ?? buildPaperSearchUrl(`${seed.title} ${topic}`);
    const inApp = buildPaperContent(seed, topic);

    return {
      id: `${seed.code}-paper-${index + 1}`,
      courseCode: seed.code,
      title: `${seed.code} Exam Practice Prompts ${index + 1}: ${topic}`,
      type: 'Past Paper' as const,
      description: `Exam-style practice paper focused on ${topic.toLowerCase()}.`,
      audience: 'Revision groups and independent learners',
      usageNotes: 'The external link opens search results, not an official past paper. The in-app prompts are generated practice, not an exam or marking scheme.',
      url: externalUrl,
      fallbackUrl: inApp,
    };
  });

  const guideResource: CatalogResource = {
    id: `${seed.code}-guide-1`,
    courseCode: seed.code,
    title: `${seed.code} Group Support Guide`,
    type: 'Guide',
    description: `Peer-support roadmap showing how to use StudyLink for ${seed.title}.`,
    audience: 'Students who feel stuck in the course',
    usageNotes: 'Start here if you do not know which resource to open first.',
    url: buildGuideContent(seed),
  };

  return [
    ...noteResources,
    ...pdfResources,
    ...podcastResources,
    ...videoResources,
    ...mcqResources,
    ...paperResources,
    guideResource,
    buildCourseLearningPathway(seed),
  ].map((resource) => ({ ...resource, isStarterMaterial: true }));
}

const courseSeeds: CourseSeed[] = [
  {
    id: 1,
    code: 'APT3060',
    title: 'Mobile Programming',
    category: 'Applied Computer Technology',
    school: 'School of Science and Technology',
    program: 'Applied Computer Technology',
    description: 'Design mobile learning experiences, connect APIs, manage storage, and build polished user interfaces.',
    level: 'Year 4',
    deliveryMode: 'Blended',
    image: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Helping students turn difficult mobile architecture concepts into practical revision steps.',
    topics: ['Android architecture basics', 'State management', 'API integration', 'Room storage', 'Testing and debugging'],
    objectives: ['Build stable mobile flows', 'Explain architecture patterns clearly', 'Prepare for implementation exams and demos'],
    aiPrompts: ['Explain MVVM in simple terms', 'Give me notes on Retrofit and Room', 'Create a quiz on lifecycle management'],
    noteTopics: ['MVVM and state management', 'Retrofit networking flow', 'Room database revision'],
    pdfTitles: ['Course outline and weekly plan', 'Mobile UI design checklist'],
    podcastTopics: ['Understanding mobile architecture without fear', 'How to remember API and storage workflows'],
    videoTopics: ['Lifecycle walkthrough', 'Navigation and state visual guide'],
    mcqTopics: ['Activity lifecycle', 'Data persistence'],
    paperTopics: ['Architecture patterns and debugging', 'API, storage, and UI integration'],
  },
  {
    id: 2,
    code: 'APT3025',
    title: 'Machine Learning',
    category: 'Applied Computer Technology',
    school: 'School of Science and Technology',
    program: 'Applied Computer Technology',
    description: 'Study supervised learning, evaluation, features, and model interpretation through practical academic use cases.',
    level: 'Year 4',
    deliveryMode: 'Online',
    image: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Making abstract AI and model-evaluation ideas easier to discuss and practice with peers.',
    topics: ['Regression', 'Classification', 'Model evaluation', 'Feature engineering', 'Bias and variance'],
    objectives: ['Interpret core ML models', 'Evaluate model performance', 'Revise AI concepts with confidence'],
    aiPrompts: ['Explain overfitting', 'Give me notes on confusion matrix', 'Create revision questions for regression'],
    noteTopics: ['Regression fundamentals', 'Classification and confusion matrix', 'Bias, variance, and model tuning'],
    pdfTitles: ['ML formulas quick sheet', 'Evaluation metrics handbook'],
    podcastTopics: ['Machine learning for non-experts', 'Remembering metrics before exams'],
    videoTopics: ['How supervised learning works', 'Visualizing underfitting and overfitting'],
    mcqTopics: ['Model evaluation', 'Feature engineering'],
    paperTopics: ['Regression and classification', 'Metrics and model improvement'],
  },
  {
    id: 3,
    code: 'CS201',
    title: 'Data Structures and Algorithms',
    category: 'Computer Science',
    school: 'School of Science and Technology',
    program: 'Computer Science',
    description: 'Learn arrays, linked structures, recursion, searching, sorting, and algorithmic problem solving.',
    level: 'Year 2',
    deliveryMode: 'In-Person',
    image: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Breaking down problem-solving anxiety through repeated guided practice.',
    topics: ['Arrays and linked lists', 'Stacks and queues', 'Trees and graphs', 'Sorting', 'Algorithm analysis'],
    objectives: ['Choose the right data structure', 'Trace algorithms correctly', 'Improve exam speed and logic'],
    aiPrompts: ['Teach me recursion', 'Give me tree traversal notes', 'Quiz me on Big O'],
    noteTopics: ['Recursion fundamentals', 'Tree traversal strategies', 'Big O analysis'],
    pdfTitles: ['Sorting algorithms cheat sheet', 'Data structure comparison table'],
    podcastTopics: ['How to think through algorithm questions', 'Beating recursion confusion'],
    videoTopics: ['Stack and queue visual explanation', 'Binary tree traversal animation guide'],
    mcqTopics: ['Algorithm complexity', 'Trees and graphs'],
    paperTopics: ['Sorting and searching', 'Recursion and complexity'],
  },
  {
    id: 4,
    code: 'BUS101',
    title: 'Introduction to Business',
    category: 'Business',
    school: 'School of Business',
    program: 'Business Administration',
    description: 'Understand entrepreneurship, operations, strategy, value creation, and business communication.',
    level: 'Year 1',
    deliveryMode: 'Blended',
    image: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Helping first-year business students connect theory to real commercial examples.',
    topics: ['Business environment', 'Entrepreneurship', 'Management functions', 'Marketing basics', 'Operations'],
    objectives: ['Explain core business terms', 'Analyze simple case studies', 'Present business ideas confidently'],
    aiPrompts: ['Summarize entrepreneurship', 'Help me understand management functions', 'Create case study questions'],
    noteTopics: ['Business environment basics', 'Entrepreneurship overview', 'Management functions'],
    pdfTitles: ['Business terms handbook', 'Case study analysis template'],
    podcastTopics: ['Business concepts in everyday language', 'Preparing for business presentations'],
    videoTopics: ['Management functions explained', 'Marketing mix visual summary'],
    mcqTopics: ['Entrepreneurship and strategy', 'Marketing principles'],
    paperTopics: ['Case study interpretation', 'Business environment and management'],
  },
  {
    id: 5,
    code: 'ACC210',
    title: 'Financial Accounting',
    category: 'Accounting',
    school: 'School of Business',
    program: 'Accounting and Finance',
    description: 'Practice journal entries, ledgers, trial balances, and statement preparation with clear accounting logic.',
    level: 'Year 2',
    deliveryMode: 'Lecture + Tutorial',
    image: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Reducing accounting panic by turning calculations into repeatable steps.',
    topics: ['Double entry', 'Ledgers', 'Trial balance', 'Income statement', 'Balance sheet'],
    objectives: ['Record transactions correctly', 'Prepare financial statements', 'Spot and correct accounting errors'],
    aiPrompts: ['Explain double entry simply', 'Give me ledger notes', 'Quiz me on trial balance'],
    noteTopics: ['Double entry rules', 'Trial balance preparation', 'Financial statements overview'],
    pdfTitles: ['Accounting formula sheet', 'Ledger practice pack'],
    podcastTopics: ['Understanding debits and credits', 'How to avoid accounting mistakes'],
    videoTopics: ['Ledger posting walkthrough', 'Statement preparation visual guide'],
    mcqTopics: ['Double entry', 'Statement interpretation'],
    paperTopics: ['Ledger and trial balance', 'Statement preparation'],
  },
  {
    id: 6,
    code: 'PHR220',
    title: 'Pharmacology Fundamentals',
    category: 'Pharmacy',
    school: 'School of Pharmacy',
    program: 'Pharmacy',
    description: 'Study drug actions, classifications, dosage concepts, and safe patient-centered pharmacology review.',
    level: 'Year 2',
    deliveryMode: 'Lab + Lecture',
    image: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Helping learners memorize pharmacology safely through grouped concepts and recall patterns.',
    topics: ['Pharmacokinetics', 'Pharmacodynamics', 'Drug classifications', 'Dosage concepts', 'Adverse effects'],
    objectives: ['Differentiate key drug actions', 'Revise mechanism and effect relationships', 'Prepare for safe clinical discussion'],
    aiPrompts: ['Explain pharmacokinetics', 'Give me notes on drug classification', 'Help me memorize adverse effects'],
    noteTopics: ['Pharmacokinetics summary', 'Pharmacodynamics essentials', 'Adverse effects revision'],
    pdfTitles: ['Drug classification handbook', 'Dosage revision summary'],
    podcastTopics: ['Memorizing pharmacology without overload', 'How to organize drug classes for exams'],
    videoTopics: ['ADME visual breakdown', 'Drug mechanism comparison'],
    mcqTopics: ['Drug classifications', 'Adverse effects'],
    paperTopics: ['Pharmacokinetics and dynamics', 'Classification and safety'],
  },
  {
    id: 7,
    code: 'NUR230',
    title: 'Medical-Surgical Nursing',
    category: 'Nursing',
    school: 'School of Pharmacy',
    program: 'Nursing',
    description: 'Develop patient-care planning, assessment, interventions, and clinical reasoning for adult care settings.',
    level: 'Year 3',
    deliveryMode: 'Clinical + Theory',
    image: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Supporting nursing students with structured care-plan thinking and fast recall.',
    topics: ['Assessment', 'Care planning', 'Common adult conditions', 'Interventions', 'Documentation'],
    objectives: ['Build sound care plans', 'Recognize common intervention priorities', 'Connect theory to ward practice'],
    aiPrompts: ['Help me write a care plan', 'Explain nursing interventions', 'Give me revision tips for adult care'],
    noteTopics: ['Patient assessment flow', 'Care plan writing', 'Intervention priorities'],
    pdfTitles: ['Care plan template', 'Adult care revision handbook'],
    podcastTopics: ['Thinking like a nurse in exams', 'Making care plans easier to remember'],
    videoTopics: ['Assessment sequence visual guide', 'Documentation and intervention review'],
    mcqTopics: ['Patient priorities', 'Care planning'],
    paperTopics: ['Adult care scenarios', 'Assessment and documentation'],
  },
  {
    id: 8,
    code: 'ENG201',
    title: 'Academic Writing',
    category: 'Communication',
    school: 'School of Humanities and Social Sciences',
    program: 'Communication and Writing Studies',
    description: 'Strengthen argument flow, citations, paragraphing, editing, and research-based academic expression.',
    level: 'Year 2',
    deliveryMode: 'Workshop',
    image: 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Helping learners who struggle to turn ideas into well-structured academic writing.',
    topics: ['Essay structure', 'Paragraph unity', 'Research use', 'Referencing', 'Editing'],
    objectives: ['Plan clearer essays', 'Use sources well', 'Improve academic confidence and presentation'],
    aiPrompts: ['Show me essay structure notes', 'Explain referencing simply', 'Help me improve my paragraph flow'],
    noteTopics: ['Essay structure essentials', 'Referencing basics', 'Editing checklist'],
    pdfTitles: ['Academic writing starter pack', 'Citation and referencing guide'],
    podcastTopics: ['Writing strong paragraphs', 'How to beat essay-writing stress'],
    videoTopics: ['Essay planning map', 'Editing and proofreading workflow'],
    mcqTopics: ['Referencing', 'Argument structure'],
    paperTopics: ['Essay planning and citation', 'Editing and structure'],
  },
  {
    id: 9,
    code: 'PSY210',
    title: 'Developmental Psychology',
    category: 'Psychology',
    school: 'School of Humanities and Social Sciences',
    program: 'Psychology',
    description: 'Explore human development across stages, major theories, and behavior patterns in social contexts.',
    level: 'Year 2',
    deliveryMode: 'Blended',
    image: 'https://images.unsplash.com/photo-1509099836639-18ba1795216d?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Making theory-heavy psychology content easier to compare and remember.',
    topics: ['Childhood development', 'Adolescence', 'Adulthood', 'Major theorists', 'Social development'],
    objectives: ['Compare developmental theories', 'Explain stage-based changes', 'Link theory to behavior examples'],
    aiPrompts: ['Compare Piaget and Erikson', 'Give me notes on adolescence', 'Quiz me on developmental stages'],
    noteTopics: ['Piaget and Erikson comparison', 'Adolescence overview', 'Adult development summary'],
    pdfTitles: ['Developmental theory comparison chart', 'Stage-by-stage revision booklet'],
    podcastTopics: ['Remembering psychology theorists', 'How to compare development stages'],
    videoTopics: ['Theory comparison visual guide', 'Human development timeline'],
    mcqTopics: ['Developmental stages', 'Theory comparison'],
    paperTopics: ['Theorists and stages', 'Behavior and development'],
  },
  {
    id: 10,
    code: 'LAW110',
    title: 'Introduction to Constitutional Law',
    category: 'Law',
    school: 'School of Humanities and Social Sciences',
    program: 'Law',
    description: 'Study constitutional structure, rights, governance, and legal interpretation in civic contexts.',
    level: 'Year 1',
    deliveryMode: 'Lecture',
    image: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=900&q=80',
    supportFocus: 'Helping students read legal ideas in simpler language before deeper case discussion.',
    topics: ['Sources of law', 'Separation of powers', 'Bill of rights', 'Judicial review', 'Constitutional interpretation'],
    objectives: ['Understand core constitutional structure', 'Explain rights clearly', 'Prepare for case and essay questions'],
    aiPrompts: ['Explain separation of powers', 'Give me notes on bill of rights', 'Help me revise judicial review'],
    noteTopics: ['Separation of powers', 'Bill of rights overview', 'Judicial review essentials'],
    pdfTitles: ['Constitutional principles booklet', 'Rights revision guide'],
    podcastTopics: ['Understanding constitutional law simply', 'How to answer legal essay questions'],
    videoTopics: ['Government structure visual guide', 'Rights and interpretation overview'],
    mcqTopics: ['Rights and freedoms', 'Legal interpretation'],
    paperTopics: ['Constitutional principles', 'Rights and judicial review'],
  },
];

export type CourseTopicLesson = {
  summary: string;
  keyIdeas: string[];
  practice: string;
  selfCheck: string[];
};

const courseTopicLessons: Record<string, CourseTopicLesson[]> = {
  APT3060: [
    { summary: 'Mobile applications are commonly separated into interface, state, domain logic, and data responsibilities. Android components have lifecycles, so screens must not assume they remain active indefinitely.', keyIdeas: ['Keep UI rendering separate from data access.', 'Use lifecycle-aware state holders so configuration changes do not discard screen state.', 'Keep long-running work out of Activity and Fragment callbacks.'], practice: 'Sketch a screen that loads a list: show the UI, state holder, repository, and data source, then trace loading, success, and error states.', selfCheck: ['What work should not live directly in an Activity?', 'How would the screen recover after rotation?'] },
    { summary: 'State is the data that determines what the interface displays. Predictable state flow makes mobile screens easier to test and prevents UI and stored data from drifting apart.', keyIdeas: ['Distinguish temporary UI state from durable application data.', 'Prefer one clear source of truth for each value.', 'Represent loading, empty, success, and failure states explicitly.'], practice: 'Model a sign-in screen with idle, submitting, validation-error, and success states; draw which event moves the screen between them.', selfCheck: ['Which values should survive a screen recreation?', 'How do explicit states prevent contradictory UI?'] },
    { summary: 'API integration connects the mobile client to a remote service using requests and responses. A reliable client handles transport failures, status codes, serialization, and slow or interrupted networks.', keyIdeas: ['Use the documented HTTP method, route, and request shape.', 'Parse and validate responses instead of assuming every request succeeds.', 'Show retryable errors and avoid duplicate submissions.'], practice: 'Trace a course-list request from user action to loading indicator, HTTP response, parsed data, and visible error if the server is unreachable.', selfCheck: ['What is the difference between a network error and an HTTP error?', 'How should a client respond to a timeout?'] },
    { summary: 'Room provides a structured local persistence layer over SQLite. Entities describe stored rows, DAOs describe queries, and a database class brings those pieces together.', keyIdeas: ['Use entities for persisted records and DAOs for explicit queries.', 'Use migrations when a schema changes so existing data is not silently lost.', 'Choose whether local data is a cache, offline source, or authoritative store.'], practice: 'Design a small notes table with an ID, course code, title, and body; write down the query needed to list notes for one course.', selfCheck: ['Why is destructive migration risky?', 'How would you keep a cached record in sync with a server?'] },
    { summary: 'Mobile testing checks behavior at different layers. Unit tests cover isolated logic, UI tests exercise interaction, and device testing reveals lifecycle, network, and compatibility issues.', keyIdeas: ['Test state transitions and boundary conditions, not only the happy path.', 'Use deterministic fakes for repositories and remote responses.', 'Reproduce rotation, process recreation, offline use, and accessibility behavior.'], practice: 'Create a test matrix for a screen that loads remote data and saves a favorite locally: include success, empty, offline, and repeated-tap cases.', selfCheck: ['Which test is fastest for a formatting function?', 'What should be tested on a real device or emulator?'] },
  ],
  APT3025: [
    { summary: 'Regression estimates a numeric target from input features. A fitted relationship describes the training data, but its usefulness must be judged on data it did not learn from.', keyIdeas: ['Separate predictors from the numeric target.', 'A lower training error alone does not prove generalization.', 'Inspect residuals and compare with a simple baseline.'], practice: 'For a house-price example, identify a target and plausible features, then explain one reason a learned relationship may fail on a new neighborhood.', selfCheck: ['When is regression appropriate?', 'Why evaluate on held-out data?'] },
    { summary: 'Classification assigns examples to categories. The decision threshold and class balance affect which errors occur, so accuracy alone can hide important failures.', keyIdeas: ['Define labels and the positive class before interpreting metrics.', 'A confusion matrix separates true and false positives and negatives.', 'Choose thresholds according to the consequences of errors.'], practice: 'For a screening classifier, describe the cost of a false negative versus a false positive and choose which metric deserves close attention.', selfCheck: ['What does recall measure?', 'Why can accuracy mislead with rare classes?'] },
    { summary: 'Model evaluation estimates how well a model will perform on unseen examples. The evaluation design must avoid using test information during training or model selection.', keyIdeas: ['Keep a final test set separate from model tuning.', 'Use cross-validation when data is limited and comparisons are needed.', 'Select metrics that match the task and error costs.'], practice: 'Compare two classifiers using a confusion matrix and explain which one you would choose for an imbalanced task.', selfCheck: ['What is data leakage?', 'Why should the test set not guide repeated tuning?'] },
    { summary: 'Feature engineering transforms raw inputs into useful representations for a model. Transformations should be justified by the data and applied consistently at training and prediction time.', keyIdeas: ['Inspect missing values, units, categories, and leakage risks.', 'Fit scaling or encoding on training data only.', 'Use domain knowledge while documenting assumptions.'], practice: 'Plan preprocessing for a dataset with numeric measurements and a category column; specify how each transformation is fitted and reused.', selfCheck: ['How can preprocessing leak test data?', 'Why retain a repeatable transformation pipeline?'] },
    { summary: 'Bias and variance describe different sources of generalization error. A model that is too simple can miss structure; one that is too flexible can fit noise in its training sample.', keyIdeas: ['Compare training and validation performance together.', 'Use regularization or simpler models to reduce overfitting.', 'More features or complexity do not automatically improve predictions.'], practice: 'A model has very low training error and much higher validation error. Diagnose the likely issue and propose two checks or remedies.', selfCheck: ['What pattern suggests underfitting?', 'What pattern suggests overfitting?'] },
  ],
  CS201: [
    { summary: 'Arrays store elements in indexed positions with constant-time access by index, while linked lists connect nodes and typically require traversal to reach a position.', keyIdeas: ['Array access is direct; middle insertions can require shifting.', 'Linked-list insertion can be efficient when the node position is already known.', 'Choose based on the operations and memory behavior required.'], practice: 'Compare an array and linked list for a workload that reads arbitrary indexes often but rarely inserts in the middle.', selfCheck: ['Which structure gives direct indexed access?', 'What work may an array insertion require?'] },
    { summary: 'Stacks use last-in, first-out ordering; queues use first-in, first-out ordering. Both restrict access to support predictable processing patterns.', keyIdeas: ['A stack commonly supports push, pop, and peek.', 'A queue commonly supports enqueue and dequeue.', 'Call stacks, undo histories, and task scheduling illustrate different use cases.'], practice: 'Choose a stack or queue for browser backtracking and for processing jobs in arrival order; justify each choice.', selfCheck: ['Which item leaves a stack first?', 'Which item leaves a queue first?'] },
    { summary: 'Trees represent hierarchical relationships; graphs represent general relationships between vertices and edges. Traversal algorithms systematically visit connected elements.', keyIdeas: ['A tree is connected and acyclic; a graph may contain cycles.', 'Breadth-first search explores by distance layers.', 'Depth-first search follows a path before backtracking; track visited nodes in cyclic graphs.'], practice: 'Draw a small prerequisite network as a graph and outline how BFS and DFS would visit it from one course.', selfCheck: ['Why does graph traversal track visited vertices?', 'Which traversal naturally finds unweighted shortest-path distance?'] },
    { summary: 'Sorting algorithms arrange values according to an ordering. Their time, memory, stability, and input assumptions affect which algorithm is appropriate.', keyIdeas: ['Trace comparisons and swaps on a small input.', 'Distinguish best, average, and worst-case behavior.', 'Stable sorting preserves the relative order of equal-key items.'], practice: 'Trace insertion sort on five values and count comparisons; explain why an already sorted input behaves differently from reverse order.', selfCheck: ['What does stability mean?', 'Why analyze more than one input arrangement?'] },
    { summary: 'Algorithm analysis estimates how time or space grows as input size grows. Big-O describes an asymptotic upper-growth class, not an exact runtime.', keyIdeas: ['Count dominant operations as input size increases.', 'Drop constant factors and lower-order terms for asymptotic comparison.', 'Nested loops, recursion, and input-dependent branches affect growth.'], practice: 'For a loop over n items containing a second loop over n items, count the approximate inner operations and state the growth class.', selfCheck: ['Why are constants omitted in Big-O?', 'What makes two nested n-length loops quadratic?'] },
  ],
  BUS101: [
    { summary: 'The business environment includes internal capabilities and external forces that influence decisions. Analysis helps an organization identify risks, constraints, and opportunities.', keyIdeas: ['Separate internal strengths and weaknesses from external opportunities and threats.', 'Consider customers, competitors, regulation, technology, and economic conditions.', 'Use evidence and time context rather than treating a framework as a prediction.'], practice: 'For a small campus café, identify one external opportunity and one threat and state what evidence you would collect.', selfCheck: ['Which factors are external to the firm?', 'Why should an environmental claim be supported with evidence?'] },
    { summary: 'Entrepreneurship identifies a customer problem and organizes resources to test and deliver a value proposition. A business idea is a hypothesis until customer evidence supports it.', keyIdeas: ['Define the customer and problem before selecting a solution.', 'Test assumptions with low-cost evidence and feedback.', 'Consider revenue, costs, operations, and ethical impact together.'], practice: 'Describe a student service idea as a customer, problem, proposed value, and one small test that could disprove your assumption.', selfCheck: ['What assumption should be tested first?', 'How does customer evidence improve an idea?'] },
    { summary: 'Management coordinates people and resources to achieve organizational goals. Planning, organizing, leading, and controlling are connected functions rather than isolated tasks.', keyIdeas: ['Planning sets objectives and routes to them.', 'Organizing assigns responsibilities and resources.', 'Leading supports people; controlling compares results with targets and prompts action.'], practice: 'A team misses a delivery deadline: explain one useful management action in each of the four functions.', selfCheck: ['How does control feed back into planning?', 'What is the difference between organizing and leading?'] },
    { summary: 'Marketing studies customer needs and creates, communicates, and delivers value. Segmentation and positioning help tailor an offer to a defined audience.', keyIdeas: ['Identify a specific target segment and its needs.', 'Align product, price, place, and promotion with the value proposition.', 'Use customer feedback and outcomes to revise the approach.'], practice: 'Choose a student audience for a low-cost tutoring service and propose one aligned choice for each element of the marketing mix.', selfCheck: ['Why is a target segment important?', 'How can price affect perceived value?'] },
    { summary: 'Operations design the processes that turn inputs into products or services. Quality, capacity, inventory, workflow, and customer demand constrain operational choices.', keyIdeas: ['Map the process from input to customer outcome.', 'Identify bottlenecks and sources of delay or rework.', 'Balance efficiency with quality, safety, and service needs.'], practice: 'Map a busy café order from arrival to handoff, identify a bottleneck, and suggest a measurable improvement.', selfCheck: ['What is a bottleneck?', 'Which measure would show whether the change helped?'] },
  ],
  ACC210: [
    { summary: 'Double-entry bookkeeping records each transaction with equal total debits and credits. The accounts affected depend on the transaction and the accounting rules used in the course.', keyIdeas: ['Identify accounts and classify each account type first.', 'Apply debit and credit rules consistently.', 'Check that total debits equal total credits; this does not guarantee every entry is correct.'], practice: 'A business buys equipment for cash. Identify the two accounts affected and explain why the entry has equal debit and credit amounts.', selfCheck: ['What does the equality of debits and credits check?', 'Can balanced entries still contain a classification error?'] },
    { summary: 'A ledger groups transactions by account so that balances and movements can be reviewed. Posting transfers journal entries into the relevant account records.', keyIdeas: ['Use the journal as the chronological record and ledger as the account-centered record.', 'Post each side of the entry to the correct account.', 'Reconcile the account balance to supporting records when appropriate.'], practice: 'Trace one credit sale from the journal into the cash/receivables and revenue accounts; state which balance changes and why.', selfCheck: ['What does a ledger organize?', 'Why must each journal side be posted?'] },
    { summary: 'A trial balance lists ledger balances at a point in time and checks whether debit totals equal credit totals. It is a useful arithmetic check, not proof that all errors are absent.', keyIdeas: ['Bring forward each ledger balance with its debit or credit side.', 'Compare total debits and credits.', 'Errors of omission, classification, or compensating amounts may still leave totals equal.'], practice: 'A trial balance is out by 120. List systematic checks you would make before proposing an adjustment.', selfCheck: ['What does a trial balance detect?', 'Name one error it may not detect.'] },
    { summary: 'An income statement reports revenues and expenses over a period to show financial performance. Recognition and classification should follow the accounting rules taught in the course.', keyIdeas: ['Distinguish income earned from cash received.', 'Match expenses to the appropriate reporting period as required.', 'Interpret profit with context; it is not the same as cash flow.'], practice: 'Explain why a service completed on credit may affect revenue before cash is collected, subject to the course accounting basis.', selfCheck: ['What period does an income statement cover?', 'Why is profit not identical to cash?'] },
    { summary: 'A balance sheet, or statement of financial position, reports assets, liabilities, and equity at a specific date. The accounting equation links these categories.', keyIdeas: ['Assets are resources controlled; liabilities are obligations; equity is the residual interest.', 'Check that assets equal liabilities plus equity.', 'Classify current and non-current items using the course rules.'], practice: 'Classify cash, a bank loan due next year, and owner capital; then explain how they relate to the accounting equation.', selfCheck: ['What is the accounting equation?', 'How does a transaction affect the statement date?'] },
  ],
  PHR220: [
    { summary: 'Pharmacokinetics describes how the body absorbs, distributes, metabolizes, and eliminates a medicine. These processes influence concentration over time and vary with patient and drug factors.', keyIdeas: ['Absorption and bioavailability affect how much reaches circulation.', 'Distribution depends on factors such as tissue perfusion and binding.', 'Metabolism and elimination affect duration; use course sources for specific drugs.'], practice: 'Using a medicine example from your course, trace ADME and identify one patient factor that could change exposure. Do not use this exercise to make treatment decisions.', selfCheck: ['What does ADME stand for?', 'Why must a drug-specific claim be checked against an approved reference?'] },
    { summary: 'Pharmacodynamics concerns the effects of a drug on the body and the relationship between concentration and response. Receptor interactions are one common mechanism, but not the only one.', keyIdeas: ['Distinguish mechanism of action from pharmacokinetic movement.', 'Relate receptor activity to a response using course-defined terms.', 'A response may vary with dose, tissue, and patient factors.'], practice: 'Compare two drug mechanisms studied in class and describe how each leads to a different physiological response; verify the details in an approved reference.', selfCheck: ['How is pharmacodynamics different from pharmacokinetics?', 'Why does mechanism not alone determine clinical choice?'] },
    { summary: 'Drug classification groups medicines by properties such as therapeutic use, mechanism, or chemical family. A class label supports learning but does not replace checking a medicine’s specific profile.', keyIdeas: ['State the classification system your course is using.', 'Compare class members for shared and distinguishing features.', 'Confirm indications, contraindications, and interactions in an approved current reference.'], practice: 'Select two medicines from one class in your course and build a comparison table of class, mechanism, use, and cautions from approved references.', selfCheck: ['What can a class membership tell you?', 'Why can’t class membership replace checking the individual drug?'] },
    { summary: 'Dosage concepts include the prescribed amount, route, timing, and patient-specific considerations. This section is for academic study only; real dosing must follow a qualified clinician and authoritative current references.', keyIdeas: ['Check units, concentration, route, and calculation assumptions carefully.', 'Distinguish a dose from a dosing interval or total daily amount.', 'Never infer or apply a patient dose from a generated study guide.'], practice: 'For a classroom calculation only, list the units and conversion steps required by a lecturer-provided problem; ask a qualified instructor to verify your method.', selfCheck: ['Which source governs a real patient dose?', 'How can unit checks reveal a calculation error?'] },
    { summary: 'Adverse effects are unwanted responses associated with medicine use. Their likelihood and seriousness depend on the medicine, patient, dose, and context, so course learning must be checked against current authoritative sources.', keyIdeas: ['Distinguish an adverse effect from an allergy or treatment failure using course definitions.', 'Consider severity, timing, and patient factors in an academic case.', 'Do not diagnose or recommend changes; escalate real concerns to a qualified professional.'], practice: 'Use an assigned case to categorize the reported event using your course framework, then cite the approved drug reference used.', selfCheck: ['Why are current references important?', 'What should a student do if the case reflects a real patient concern?'] },
  ],
  NUR230: [
    { summary: 'Assessment gathers subjective and objective information to understand a person’s current condition. Findings should be accurate, relevant, and interpreted within the limits of the student’s role and local protocols.', keyIdeas: ['Separate what the patient reports from what is observed or measured.', 'Prioritize immediate safety concerns and changes from baseline.', 'Validate unexpected findings and escalate according to clinical policy.'], practice: 'For a simulated adult-care case, organize the given findings into subjective, objective, priority, and follow-up data without inventing missing observations.', selfCheck: ['What is subjective data?', 'How should an unexpected safety concern be escalated in your placement?'] },
    { summary: 'Care planning links assessed needs to patient-centered goals, interventions, and evaluation. A useful plan is specific, evidence-informed, and revised when the patient’s response changes.', keyIdeas: ['Prioritize needs based on assessment and safety.', 'Write measurable goals with a time frame.', 'Connect each intervention to a rationale and evaluate the outcome.'], practice: 'Using a lecturer-provided case, draft one measurable goal and a matching intervention; cite the course source or policy supporting it.', selfCheck: ['How can a goal be measured?', 'What should prompt a care plan review?'] },
    { summary: 'Common adult conditions are studied through mechanisms, signs and symptoms, assessment findings, and care priorities. This course guide is educational and cannot support diagnosis or treatment of an actual person.', keyIdeas: ['Use the condition-specific course outline and current clinical references.', 'Connect pathophysiology to expected findings rather than memorizing lists alone.', 'Consider comorbidities and individual context in supervised academic cases.'], practice: 'For one condition from class, draw a chain from underlying process to expected findings and list which details require confirmation from an assigned source.', selfCheck: ['How does pathophysiology explain a finding?', 'What should you do with a real patient concern?'] },
    { summary: 'Interventions are actions selected to meet identified goals and should be appropriate to the patient, evidence, scope, and local policy. Evaluation checks whether the expected outcome occurred.', keyIdeas: ['Link intervention to an assessed need and measurable goal.', 'Use evidence and authorized protocols.', 'Monitor response and report deterioration promptly.'], practice: 'Compare two interventions proposed in a supervised case; justify which aligns with the stated goal and what response should be monitored.', selfCheck: ['What assessment supports this intervention?', 'How would you evaluate its effect?'] },
    { summary: 'Clinical documentation creates a clear, timely record of assessment, decisions, actions, and response. Records should be factual, respectful, secure, and consistent with local requirements.', keyIdeas: ['Document observed facts and patient-reported information accurately.', 'Record timing and relevant follow-up.', 'Protect confidentiality and follow facility policy for corrections and access.'], practice: 'Rewrite a vague simulated note as a concise factual entry, preserving only information actually provided in the case.', selfCheck: ['Why avoid assumptions in a record?', 'Which local documentation rules must students follow?'] },
  ],
  ENG201: [
    { summary: 'An academic essay makes a focused claim and develops it through an organized introduction, body, and conclusion. Structure should help the reader follow how evidence supports the argument.', keyIdeas: ['Answer the exact task and define the scope.', 'Give each paragraph one main claim that advances the thesis.', 'Use the conclusion to synthesize rather than introduce new evidence.'], practice: 'Turn an assignment prompt into a one-sentence thesis and a three-part outline; check that each section answers the task.', selfCheck: ['What makes a thesis arguable and focused?', 'How does each body paragraph support it?'] },
    { summary: 'Paragraph unity means that sentences in a paragraph work together to develop one controlling idea. Topic sentences, evidence, explanation, and links create a coherent unit.', keyIdeas: ['Start with a clear point relevant to the thesis.', 'Introduce and explain evidence rather than dropping in quotations.', 'Remove sentences that do not support the paragraph’s main point.'], practice: 'Highlight the claim, evidence, and explanation in one draft paragraph; move or revise any sentence that does not support its claim.', selfCheck: ['What role does explanation play after evidence?', 'How can you spot a paragraph that has lost unity?'] },
    { summary: 'Research use involves finding relevant sources, evaluating their credibility and fit, and integrating them to support a claim. A source should be represented accurately and acknowledged.', keyIdeas: ['Check author, publication context, date, evidence, and relevance.', 'Paraphrase ideas faithfully and cite them according to course requirements.', 'Use sources to support your reasoning rather than replace it.'], practice: 'Choose one source from an assignment bibliography; record its claim, evidence, limitation, and the paragraph where it could support your argument.', selfCheck: ['What makes a source relevant to a specific claim?', 'Why does paraphrase still require citation?'] },
    { summary: 'Referencing identifies borrowed ideas and lets readers locate the sources. The required style is determined by the course or institution, and different styles have different rules.', keyIdeas: ['Track bibliographic details when you first use a source.', 'Match in-text citations and reference-list entries.', 'Follow the assigned style guide for punctuation, ordering, and source types.'], practice: 'Take one source used in class and format its citation using the official style guide your instructor specified; compare each field with the source record.', selfCheck: ['Which style guide should you follow?', 'How do in-text citations relate to the reference list?'] },
    { summary: 'Editing revises meaning and organization; proofreading checks surface errors after larger changes are complete. Separating the passes makes review more deliberate.', keyIdeas: ['Revise argument, evidence, paragraph order, and clarity first.', 'Proofread grammar, spelling, citations, and formatting in a later pass.', 'Read a final version against the assignment requirements.'], practice: 'Review a draft once for argument and evidence, then separately for sentence-level and citation errors; record the changes made in each pass.', selfCheck: ['Why edit structure before proofreading?', 'What checklist can confirm submission requirements?'] },
  ],
  PSY210: [
    { summary: 'Childhood development describes changes in physical, cognitive, emotional, and social domains. Developmental patterns are influenced by interacting biological, relational, and cultural contexts.', keyIdeas: ['Separate domains for analysis while recognizing they interact.', 'Use age ranges as broad patterns, not rigid predictions for every child.', 'Support claims with the course’s assigned evidence and framework.'], practice: 'Analyze a classroom scenario by identifying one observation in two developmental domains and one contextual factor that may shape them.', selfCheck: ['Why are stages not exact predictions for every individual?', 'How can context affect an observation?'] },
    { summary: 'Adolescence involves developmental change alongside social, cultural, and individual variation. Theories help interpret patterns but should not be treated as a complete description of every young person.', keyIdeas: ['Consider identity, relationships, cognition, and context together.', 'Distinguish a theoretical account from an observed individual.', 'Avoid treating cultural assumptions as universal evidence.'], practice: 'Compare two theoretical explanations from your course for an adolescent behavior and state what evidence would help distinguish them.', selfCheck: ['What is a limitation of applying one theory universally?', 'How can context change interpretation?'] },
    { summary: 'Adulthood includes transitions and continued development rather than a single fixed endpoint. Roles, health, relationships, and social conditions shape trajectories across adult life.', keyIdeas: ['Avoid assuming one universal adult pathway.', 'Distinguish age-related patterns from cohort and context effects.', 'Use evidence and the course framework when comparing stages.'], practice: 'Map a hypothetical adult transition across personal, relational, and social factors; label which claims are theory-based and which need evidence.', selfCheck: ['How can context shape adult development?', 'Why distinguish age and cohort effects?'] },
    { summary: 'Developmental theories offer structured explanations of change and continuity. Compare theories by their assumptions, mechanisms, evidence, and limits rather than memorizing names alone.', keyIdeas: ['State what a theory treats as the main driver of development.', 'Compare concepts at the same developmental question or level.', 'Note evidence and limitations for the context being discussed.'], practice: 'Build a comparison table for two theorists from your syllabus: assumptions, key concepts, view of change, evidence, and limitation.', selfCheck: ['What is a useful basis for comparing theorists?', 'Why discuss a theory’s limitations?'] },
    { summary: 'Social development concerns how relationships, norms, institutions, and culture shape interaction and social understanding. Influence can be reciprocal: people also affect their social environments.', keyIdeas: ['Consider family, peers, school, community, and media contexts.', 'Distinguish individual behavior from the social conditions around it.', 'Avoid reducing complex outcomes to one influence without evidence.'], practice: 'For a course case, draw a social-context map and explain two possible influences while identifying what information is missing.', selfCheck: ['How can social contexts interact?', 'What evidence would support a causal claim?'] },
  ],
  LAW110: [
    { summary: 'Sources of law identify where legal rules and authority come from in a particular jurisdiction, such as a constitution, legislation, precedent, or other recognized sources. The hierarchy and operation vary by jurisdiction.', keyIdeas: ['Identify the jurisdiction and applicable course framework first.', 'Distinguish primary legal authority from commentary about the law.', 'Cite the exact legal source and verify it is current.'], practice: 'For a hypothetical legal question from class, list which sources you would consult and explain why each may be relevant; do not assume rules across jurisdictions match.', selfCheck: ['Why must the jurisdiction be specified?', 'How does primary authority differ from commentary?'] },
    { summary: 'Separation of powers allocates public functions among institutions and may include checks that limit concentrated authority. The structure differs across constitutional systems.', keyIdeas: ['Identify the institutions and functions defined by the relevant constitution.', 'Explain both allocation and checks, not just list branches.', 'Use jurisdiction-specific constitutional text and cases assigned in class.'], practice: 'Map one hypothetical government action to the relevant institutions and identify which constitutional check your course materials recognize.', selfCheck: ['What problem is separation intended to address?', 'Why can institutional arrangements differ by country?'] },
    { summary: 'A bill of rights sets out protections recognized within a constitutional system. The scope, limitations, enforcement, and remedies depend on the applicable constitutional text and case law.', keyIdeas: ['Read the exact right and any limitation clause.', 'Distinguish the right-holder, duty-bearer, and state action where relevant.', 'Use current jurisdiction-specific precedent and course tests.'], practice: 'Use an assigned case to identify the right at issue, the state action, the legal test taught, and the outcome; cite the course source.', selfCheck: ['Can a right have lawful limits?', 'Which source determines the test in this jurisdiction?'] },
    { summary: 'Judicial review is a process through which courts examine the legality or constitutionality of decisions or laws within their authority. Grounds, standing, procedure, and remedies vary by jurisdiction.', keyIdeas: ['Identify the reviewing court’s legal authority.', 'Separate the review ground from the remedy sought.', 'Apply the test from the relevant statute, constitution, or assigned precedent.'], practice: 'Outline a course case by separating issue, review ground, governing authority, application, and possible remedy.', selfCheck: ['What is being reviewed?', 'Why should grounds and remedies be analyzed separately?'] },
    { summary: 'Constitutional interpretation uses accepted methods to determine the meaning and application of constitutional text. Courts may consider text, structure, history, precedent, purpose, or other approaches recognized in the jurisdiction.', keyIdeas: ['Start with the exact provision and legal question.', 'Name the interpretive method and authority supporting it.', 'Explain how a different method could affect the result.'], practice: 'Compare two interpretive approaches discussed in class on an assigned provision and support each with course sources.', selfCheck: ['Which interpretive methods does your course recognize?', 'How can the chosen method affect an outcome?'] },
  ],
};

const catalogCourses: CatalogCourse[] = courseSeeds.map((seed) => ({
  ...seed,
  resources: createResources(seed),
}));

export function getCourseTopicLesson(courseCode: string, topic: string): CourseTopicLesson | null {
  const course = getCatalogCourseByCode(courseCode);
  const index = course?.topics.findIndex((courseTopic) => courseTopic === topic) ?? -1;
  if (index < 0) return null;
  return courseTopicLessons[courseCode.toUpperCase()]?.[index] || null;
}

function buildGeneratedCourseResources(course: { code?: string; title?: string; description?: string; topics?: string[]; objectives?: string[] }) {
  const courseCode = String(course.code || 'COURSE');
  const materials = buildCourseStarterMaterials(course);
  const typeMap: Record<string, CatalogResourceType> = {
    Notes: 'Note',
    'Study guide': 'Guide',
    'Practice questions': 'MCQ',
    'Worked-example template': 'Guide',
    'Study plan': 'Guide',
    'Group discussion guide': 'Guide',
    'Audio revision script': 'Guide',
    'Visual walkthrough': 'Guide',
    'Exam practice prompts': 'Guide',
  };

  return materials.map((material, index) => {
    const body = buildSection('How to use this study aid', buildParagraph(material.description))
      + buildSection('Study material', buildList(material.body))
      + buildFooter('StudyLink-generated starter material. It is not official course content; verify subject details with your lecturer and course materials.');
    const url = buildDataUrl(material.title, body);
    return {
      id: `${courseCode}-starter-${index + 1}`,
      courseCode,
      title: material.title,
      type: typeMap[material.type] || 'Guide',
      description: material.description,
      audience: 'All students · generated study aid',
      usageNotes: 'This starter material is generated from course metadata and is not an official lecture note or past paper.',
      url,
      fallbackUrl: url,
      isStarterMaterial: true,
    };
  });
}

export function getAllCatalogCourses() {
  return catalogCourses;
}

export function getCatalogCourseById(id?: string | number | null) {
  return catalogCourses.find((course) => String(course.id) === String(id) || course.code.toLowerCase() === String(id || '').toLowerCase()) || null;
}

export function getCatalogCourseByCode(code?: string | null) {
  return catalogCourses.find((course) => course.code.toLowerCase() === String(code || '').toLowerCase()) || null;
}

export function getAllCatalogResources() {
  return catalogCourses.flatMap((course) => course.resources);
}

export function getResourcesForCourse(code?: string | null) {
  return getCatalogCourseByCode(code)?.resources || [];
}

export function getCatalogSchools() {
  return Array.from(
    catalogCourses.reduce((map, course) => {
      const current = map.get(course.school) || { name: course.school, programs: new Set<string>(), courseCount: 0 };
      current.programs.add(course.program);
      current.courseCount += 1;
      map.set(course.school, current);
      return map;
    }, new Map<string, { name: string; programs: Set<string>; courseCount: number }>()),
  ).map(([, value]) => ({
    name: value.name,
    programCount: value.programs.size,
    courseCount: value.courseCount,
  }));
}

export function getProgramsForSchool(school?: string | null) {
  const matchedCourses = school
    ? catalogCourses.filter((course) => course.school === school)
    : catalogCourses;

  return Array.from(
    matchedCourses.reduce((map, course) => {
      const current = map.get(course.program) || { name: course.program, school: course.school, courseCount: 0 };
      current.courseCount += 1;
      map.set(course.program, current);
      return map;
    }, new Map<string, { name: string; school: string; courseCount: number }>()),
  ).map(([, value]) => value);
}

export function getSupplementalEnrollmentCodes() {
  if (typeof localStorage === 'undefined') {
    return [];
  }

  try {
    const raw = localStorage.getItem(ENROLLMENT_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export function saveSupplementalEnrollmentCode(code: string) {
  if (typeof localStorage === 'undefined') {
    return;
  }

  const current = new Set(getSupplementalEnrollmentCodes());
  current.add(code);
  localStorage.setItem(ENROLLMENT_STORAGE_KEY, JSON.stringify(Array.from(current)));
}

export function buildMergedCourses(apiCourses: any[] = []) {
  const apiByCode = new Map(
    apiCourses
      .filter((course) => course?.code)
      .map((course) => [String(course.code).toLowerCase(), course]),
  );
  const supplementalEnrollments = new Set(getSupplementalEnrollmentCodes().map((code) => code.toLowerCase()));

  const mergedCatalogCourses = catalogCourses.map((catalogCourse) => {
    const apiCourse = apiByCode.get(catalogCourse.code.toLowerCase());
    return {
      id: apiCourse?.id ?? catalogCourse.code,
      code: catalogCourse.code,
      category: apiCourse?.category || catalogCourse.category,
      title: apiCourse?.title || catalogCourse.title,
      description: apiCourse?.description || catalogCourse.description,
      image: apiCourse?.image || catalogCourse.image,
      level: apiCourse?.level || catalogCourse.level,
      deliveryMode: apiCourse?.deliveryMode || catalogCourse.deliveryMode,
      enrolledCount: apiCourse?.enrolledCount ?? 0,
      relatedGroupCount: apiCourse?.relatedGroupCount ?? 0,
      upcomingSessionCount: apiCourse?.upcomingSessionCount ?? 0,
      isEnrolled: Boolean(apiCourse?.isEnrolled) || supplementalEnrollments.has(catalogCourse.code.toLowerCase()),
      school: apiCourse?.school || catalogCourse.school,
      program: apiCourse?.program || catalogCourse.program,
      supportFocus: catalogCourse.supportFocus,
      resourceCount: catalogCourse.resources.length,
      podcastCount: catalogCourse.resources.filter((resource) => resource.type === 'Podcast').length,
      pdfCount: catalogCourse.resources.filter((resource) => resource.type === 'PDF').length,
      noteCount: catalogCourse.resources.filter((resource) => resource.type === 'Note').length,
    };
  });

  const catalogCodes = new Set(mergedCatalogCourses.map((course) => course.code.toLowerCase()));
  const extraApiCourses = apiCourses
    .filter((course) => !catalogCodes.has(String(course.code || '').toLowerCase()))
    .map((course) => {
      const starterResources = buildGeneratedCourseResources(course);
      return {
        ...course,
        school: course.school || course.category || 'General',
        program: course.program || course.category || 'General Studies',
        supportFocus: 'Additional academic support within StudyLink.',
        resourceCount: starterResources.length,
        podcastCount: starterResources.filter((resource) => resource.type === 'Podcast').length,
        pdfCount: starterResources.filter((resource) => resource.type === 'PDF').length,
        noteCount: starterResources.filter((resource) => resource.type === 'Note').length,
        resources: starterResources,
        hasStarterMaterials: true,
      };
    });

  return [...mergedCatalogCourses, ...extraApiCourses].sort((left, right) => String(left.code).localeCompare(String(right.code)));
}

export function buildCourseContent(courseLike: { id?: string | number; code?: string; title?: string; category?: string; description?: string; image?: string; level?: string; deliveryMode?: string; enrolledCount?: number; isEnrolled?: boolean; students?: any[]; groups?: any[]; sessions?: any[]; resources?: Array<Record<string, any>>; topics?: string[]; objectives?: string[] } | null) {
  const catalogCourse = getCatalogCourseByCode(courseLike?.code || '') || getCatalogCourseById(courseLike?.id);

  if (!catalogCourse && !courseLike) {
    return null;
  }

  const baseCode = courseLike?.code || catalogCourse?.code || 'COURSE';
  const courseTitle = courseLike?.title || catalogCourse?.title || 'Course Support Hub';
  const serverResources = Array.isArray(courseLike?.resources) ? courseLike.resources.map((resource, index) => ({
    id: String(resource.id || `${baseCode}-server-${index}`),
    courseCode: String(resource.courseCode || resource.course_code || baseCode),
    title: String(resource.title || 'Course material'),
    type: (String(resource.type || resource.resource_type || 'Guide') === 'resource' ? 'Guide' : String(resource.type || resource.resource_type || 'Guide')) as CatalogResourceType,
    description: String(resource.description || resource.sourceNote || resource.source_note || 'Course material shared for this class.'),
    audience: String(resource.audience || 'Course students'),
    usageNotes: String(resource.usageNotes || resource.usage_notes || 'Check this material against your current course outline.'),
    url: String(resource.url || ''),
    isStarterMaterial: false,
  })) : [];
  const fallbackResources = catalogCourse?.resources || buildGeneratedCourseResources({
    code: baseCode,
    title: courseTitle,
    description: courseLike?.description || '',
    topics: catalogCourse?.topics || courseLike?.topics || [],
    objectives: catalogCourse?.objectives || courseLike?.objectives || [],
  });
  const courseTopics = catalogCourse?.topics
    || courseLike?.topics
    || Array.from(new Set(serverResources.map((resource) => resource.title).filter(Boolean)));
  const courseObjectives = catalogCourse?.objectives
    || courseLike?.objectives
    || ['Use the official course outline and lecturer guidance to confirm the learning outcomes.'];
  const resourceTitles = new Set(serverResources.map((resource) => resource.title.toLowerCase()));
  const resources = [
    ...serverResources,
    ...fallbackResources.filter((resource) => !resourceTitles.has(resource.title.toLowerCase())),
  ];

  return {
    id: courseLike?.id ?? catalogCourse?.id ?? 0,
    code: baseCode,
    category: courseLike?.category || catalogCourse?.category || 'General',
    school: catalogCourse?.school || 'General',
    program: catalogCourse?.program || courseLike?.category || 'General Studies',
    title: courseTitle,
    description: courseLike?.description || catalogCourse?.description || 'A study support hub with notes, PDFs, podcasts, and revision guidance.',
    image: courseLike?.image || catalogCourse?.image || '',
    level: courseLike?.level || catalogCourse?.level || 'Year 1',
    deliveryMode: courseLike?.deliveryMode || catalogCourse?.deliveryMode || 'Blended',
    enrolledCount: courseLike?.enrolledCount ?? 0,
    isEnrolled: Boolean(courseLike?.isEnrolled) || getSupplementalEnrollmentCodes().map((item) => item.toLowerCase()).includes(baseCode.toLowerCase()),
    students: courseLike?.students || [],
    groups: courseLike?.groups || [],
    sessions: courseLike?.sessions || [],
    supportFocus: catalogCourse?.supportFocus || 'Peer-based academic support.',
    topics: courseTopics.length ? courseTopics : [courseTitle],
    objectives: courseObjectives,
    aiPrompts: catalogCourse?.aiPrompts || [],
    resources,
    hasStarterMaterials: resources.some((resource) => resource.isStarterMaterial),
  };
}

export function buildStudyLinkAiResponse(question: string, selectedCourseCode?: string | null): StudyLinkAiResponse {
  const normalizedQuestion = String(question || '').trim().toLowerCase();
  const selectedCourse = getCatalogCourseByCode(selectedCourseCode || '');
  const fallbackCourse = selectedCourse || catalogCourses.find((course) =>
    normalizedQuestion.includes(course.code.toLowerCase()) || normalizedQuestion.includes(course.title.toLowerCase()),
  ) || catalogCourses[0];

  const matchedTopics = fallbackCourse.topics.filter((topic) =>
    normalizedQuestion.split(/\W+/).some((part) => part && topic.toLowerCase().includes(part)),
  );
  const focusTopic = matchedTopics[0] || fallbackCourse.topics[0];
  const recommendedResources = fallbackCourse.resources.filter((resource) =>
    resource.title.toLowerCase().includes(focusTopic.toLowerCase().split(' ')[0]),
  ).slice(0, 4);

  const noteFallback = fallbackCourse.resources.filter((resource) => resource.type === 'Note').slice(0, 2);
  const finalResources = recommendedResources.length > 0 ? recommendedResources : noteFallback;

  const externalLinks = [
    { label: 'Search PDFs', url: buildPdfSearchUrl(`${fallbackCourse.title} ${focusTopic}`) },
    { label: 'Search YouTube', url: buildYoutubeSearchUrl(`${fallbackCourse.title} ${focusTopic}`) },
    { label: 'Search Scholar', url: buildScholarSearchUrl(`${fallbackCourse.title} ${focusTopic}`) },
    { label: 'Search MCQs', url: buildMcqSearchUrl(`${fallbackCourse.title} ${focusTopic}`) },
  ];

  return {
    headline: `${fallbackCourse.code}: ${focusTopic}`,
    explanation: `StudyLink AI recommends starting with ${focusTopic.toLowerCase()} in ${fallbackCourse.title}. Begin by understanding the concept clearly, then link it to the course outcomes, practical examples, and likely exam questions. Use the steps below to build depth, retain the idea, and apply it to real study tasks.`,
    nextSteps: [
      `Define ${focusTopic.toLowerCase()} in your own words and note how it appears in ${fallbackCourse.title}.`,
      `Compare the concept with one related topic from the course so you can see the difference clearly.`,
      `Open one note or PDF and outline the main stages, formulas, or definitions it uses.`,
      `Watch a video or listen to a podcast to reinforce the idea through another learning mode.`,
      `Try one practice question or MCQ on the topic, then explain the answer aloud.`,
      'After each pass, write a short summary to lock the learning and identify any weak points to revisit.',
    ],
    focusAreas: [
      `Core definition and why ${focusTopic.toLowerCase()} matters in ${fallbackCourse.title}.`, 
      `Common mistakes or misconceptions students make with this topic.`, 
      `How the topic is used in assignments, exams, or practical tasks.`, 
      `A short example or scenario that makes the idea concrete.`, 
    ],
    studyTips: [
      'Break the topic into small parts and study one part at a time.',
      'Write a simple explanation as if you were teaching a friend.',
      'Use notes, video, and practice together to build deeper understanding.',
      'Review the same idea again after a short break to strengthen recall.',
    ],
    recommendedResources: finalResources,
    peerAdvice: `If this course feels difficult, do not study it alone. Use the notes first, then take the same topic into your StudyLink group discussion for faster understanding.`,
    externalLinks,
  };
}
