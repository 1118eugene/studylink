export const studyAssistantModes = [
  { id: 'explain', label: 'Explain a topic', prompt: 'Explain this topic in simple steps and give a practical example.' },
  { id: 'notes', label: 'Make study notes', prompt: 'Create concise, structured study notes with key terms and a short recap.' },
  { id: 'quiz', label: 'Quiz me', prompt: 'Create a short practice quiz with answers and explanations after the questions.' },
  { id: 'study-plan', label: 'Build a study plan', prompt: 'Build a realistic 7-day study plan for the topic, with short daily tasks and self-checks.' },
  { id: 'summarize', label: 'Summarize material', prompt: 'Summarize the course materials listed for this course and identify what I should review first.' },
];

export function buildCourseStarterMaterials(course = {}) {
  const title = String(course.title || course.name || course.code || 'Course').trim();
  const code = String(course.code || '').trim();
  const description = String(course.description || '').trim();
  const heading = code ? `${code} · ${title}` : title;
  const contextLine = description || `Use your official course outline and lecture materials to identify the assessed concepts in ${title}.`;
  const topics = Array.isArray(course.topics)
    ? course.topics.map((topic) => String(topic || '').trim()).filter(Boolean).slice(0, 8)
    : [];
  const objectives = Array.isArray(course.objectives)
    ? course.objectives.map((objective) => String(objective || '').trim()).filter(Boolean).slice(0, 6)
    : [];
  const topicList = topics.length ? topics : ['List the topics from your current course outline'];
  const objectiveList = objectives.length
    ? objectives
    : ['Use the official course learning outcomes to decide what you should be able to explain and apply.'];

  return [
    {
      type: 'Notes',
      title: `${heading}: Course study notes framework`,
      description: `A topic-by-topic note framework for ${title}; check subject definitions against your lecturer's material.`,
      body: [
        `Course focus: ${contextLine}`,
        `Topic map: ${topicList.join('; ')}.`,
        `Learning outcomes to check: ${objectiveList.join('; ')}.`,
        ...topicList.map((topic) => `For "${topic}", capture the lecturer's definition, one worked example from class, a common error, and the source or lecture where it was taught.`),
        'Close the notes and explain each topic from memory. Mark gaps as questions instead of guessing.',
        'Verify terminology, formulas, and interpretations against the official course outline and teaching materials.',
      ],
      official: false,
    },
    {
      type: 'Study guide',
      title: `${heading}: Topic map and revision checklist`,
      description: 'A course-specific sequence for organizing the listed topics and checking them against your official outcomes.',
      body: [
        `Course context: ${contextLine}`,
        `Work through these topics in order: ${topicList.join(' → ')}.`,
        `Use these course outcomes as your destination: ${objectiveList.join('; ')}.`,
        'For each topic, write what you can explain, what you can apply, and what you still need to ask.',
        'Connect each topic to at least one earlier topic and one course outcome.',
        'Before an assessment, revisit weak areas first and practise retrieval without looking at the notes.',
      ],
      official: false,
    },
    {
      type: 'Practice questions',
      title: `${heading}: Active-recall question set`,
      description: 'Topic-linked prompts for practising recall and application; not an official quiz or examination.',
      body: [
        ...topicList.map((topic, index) => `${index + 1}. Without notes, explain "${topic}" and give a course example; then check your explanation against the lecture material.`),
        `${topicList.length + 1}. Choose two listed topics and explain how they connect or differ.`,
        `${topicList.length + 2}. Apply one topic to a new problem and show each reasoning step.`,
        'Self-check: identify the specific course source that confirms your answer. These prompts do not have an official answer key.',
      ],
      official: false,
    },
    {
      type: 'Worked-example template',
      title: `${heading}: Problem-solving worksheet`,
      description: 'A reusable worked-example worksheet that asks you to apply one of the course topics.',
      body: [
        `1. Select the relevant topic: ${topicList.join(', ')}.`,
        '2. Restate the problem and identify the required result or command word.',
        '3. List the course evidence, definitions, rules, or data you will use and cite where they came from.',
        '4. Show each step and explain why it follows; include assumptions and check calculations or evidence.',
        '5. Interpret the result and compare it with the relevant official learning outcome.',
      ],
      official: false,
    },
    {
      type: 'Study plan',
      title: `${heading}: Seven-day catch-up plan`,
      description: `A one-week plan that works through ${topicList.length} course topics using retrieval and practice.`,
      body: [
        `Day 1: preview ${topicList.slice(0, Math.ceil(topicList.length / 2)).join(' and ')}; write down what you already know and what you need to verify.`,
        `Day 2: study ${topicList[0]} from the official material, then summarize it from memory.`,
        `Day 3: study ${topicList[Math.min(1, topicList.length - 1)]}; complete one related example and explain your steps.`,
        `Day 4: review ${topicList.slice(Math.ceil(topicList.length / 2)).join(' and ') || topicList[topicList.length - 1]}; make questions for unclear points.`,
        'Day 5: attempt a course problem without notes, then use lecture materials to correct it.',
        'Day 6: mix two topics in one practice task or explanation; ask a study group or lecturer about remaining gaps.',
        `Day 7: self-test all topics (${topicList.join(', ')}) and check progress against: ${objectiveList.join('; ')}.`,
      ],
      official: false,
    },
    {
      type: 'Group discussion guide',
      title: `${heading}: Study-group discussion guide`,
      description: 'A peer-learning session plan based on this course topic map.',
      body: [
        `Choose one or two topics from this course: ${topicList.join(', ')}.`,
        'Each member names one difficult point and what they have already tried.',
        'Agree on the course source to use so the discussion stays aligned with the lecturer.',
        'Take turns explaining the topic from memory; listeners ask for an example and a source.',
        'Work one course example together; every member explains a different step.',
        'End by recording unresolved questions to take to the lecturer or tutor.',
      ],
      official: false,
    },
    {
      type: 'Audio revision script',
      title: `${heading}: Five-minute audio revision script`,
      description: 'A read-aloud active-recall script using the course topic map; no audio recording is included.',
      body: [
        `Opening: Today I am reviewing ${title}. The topics are ${topicList.join(', ')}.`,
        'For each topic, say its definition, explain how it connects to an outcome, and give an example from the lecture or reading.',
        'Pause and recall the steps or evidence without looking at your notes.',
        'Name one point that remains unclear and write a question for your lecturer or study group.',
        'Close by summarizing the topic in three sentences and checking those sentences against the official material.',
      ],
      official: false,
    },
    {
      type: 'Visual walkthrough',
      title: `${heading}: Concept-map and worked-example storyboard`,
      description: 'A visual organizer for connecting course topics and building a worked example.',
      body: [
        `Frame 1: write the course outcome and select a topic from ${topicList.join(', ')}.`,
        'Frame 2: connect the topic to related course ideas with arrows labelled by their relationship.',
        'Frame 3: show one example and annotate each reasoning step.',
        'Frame 4: highlight a common error and how to check for it.',
        'Frame 5: finish with one recall question and the official source to review.',
      ],
      official: false,
    },
    {
      type: 'Exam practice prompts',
      title: `${heading}: Exam-style practice prompts`,
      description: 'Course-topic practice prompts for revision; not official past-paper questions or a marking scheme.',
      body: [
        `1. Explain ${topicList[0]} in your own words and support it with an example from an official course source.`,
        `2. Compare ${topicList[0]} with ${topicList[Math.min(1, topicList.length - 1)]}; identify the important distinction.`,
        `3. Apply one of these topics (${topicList.join(', ')}) to an unfamiliar example and show your reasoning.`,
        `4. Evaluate a proposed solution using the course outcomes: ${objectiveList.join('; ')}.`,
        '5. Review your answer against the marking guidance and lecture materials; no official marking scheme is provided here.',
      ],
      official: false,
    },
  ];
}

function cleanList(values, fallback) {
  const clean = Array.isArray(values)
    ? values.map((value) => String(value || '').trim()).filter(Boolean).slice(0, 8)
    : [];
  return clean.length ? clean : fallback;
}

function pickTopic(question, topics, courseTitle) {
  const normalized = question.toLowerCase();
  const matched = topics.find((topic) => normalized.includes(topic.toLowerCase()));
  if (matched) return matched;

  const meaningfulWords = normalized
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3 && !['explain', 'please', 'about', 'notes', 'help', 'course', 'study', 'make', 'give', 'what', 'with', 'this', 'that'].includes(word));
  const relevant = topics.find((topic) => meaningfulWords.some((word) => topic.toLowerCase().includes(word)));
  return relevant || topics[0] || courseTitle || 'the topic you are studying';
}

function makeQuiz(topic) {
  return [
    `Quick check: explain ${topic} in one sentence without looking at your notes.`,
    `Application: give one example of how ${topic} appears in a course problem or real situation.`,
    `Compare: what is one idea that is often confused with ${topic}, and how are they different?`,
  ];
}

export function buildLocalStudyReply({ question, course = {}, resources = [], history = [] }) {
  const safeQuestion = String(question || '').trim().slice(0, 2000);
  const courseTitle = String(course.title || course.name || course.code || 'your course');
  const courseCode = String(course.code || '');
  const topics = cleanList(course.topics, []);
  const objectives = cleanList(course.objectives, []);
  const priorQuestions = Array.isArray(history)
    ? history.filter((message) => message?.role === 'user').slice(-3).map((message) => String(message.content || '')).join(' ')
    : '';
  const topic = pickTopic(`${priorQuestions} ${safeQuestion}`, topics, courseTitle);
  const normalized = safeQuestion.toLowerCase();
  const matchingResources = (Array.isArray(resources) ? resources : [])
    .filter((resource) => {
      const terms = `${resource.title || ''} ${resource.description || ''} ${resource.type || resource.resource_type || ''}`.toLowerCase();
      const firstTerm = topic.toLowerCase().split(/\s+/)[0];
      return firstTerm.length > 2 && terms.includes(firstTerm);
    })
    .slice(0, 4);
  const recommended = matchingResources.length
    ? matchingResources
    : (Array.isArray(resources) ? resources : []).slice(0, 3);
  const resourceLines = recommended.length
    ? recommended.map((resource) => `- ${resource.title}${resource.type || resource.resource_type ? ` (${resource.type || resource.resource_type})` : ''}`)
    : ['- No verified course materials are linked yet. Ask your lecturer or course administrator to add the official notes, readings, and past papers.'];

  const focus = topics.length
    ? topics.slice(0, 4).map((item) => `- ${item}`)
    : ['- Identify the course outcome and exact topic from your lecture notes.', '- Bring a worked example or question into the chat to get targeted help.'];

  if (/\b(quiz|mcq|test me|practice questions|exam questions)\b/.test(normalized)) {
    return `Let's practise ${topic} in ${courseTitle}.\n\n${makeQuiz(topic).map((item, index) => `${index + 1}. ${item}`).join('\n')}\n\nTry answering before checking your notes. Then send me your answers and I can help you reason through them. These are generated practice questions, not official exam questions.`;
  }

  if (/\b(plan|schedule|revision timetable|study plan)\b/.test(normalized)) {
    return `A practical 7-day plan for ${topic} (${courseCode || courseTitle}):\n\nDay 1 — List what you know and mark unclear terms.\nDay 2 — Review the most relevant course note or reading; write a short summary.\nDay 3 — Work through one example slowly and explain each step.\nDay 4 — Practise without looking at notes; record where you got stuck.\nDay 5 — Ask a classmate or study group to compare explanations.\nDay 6 — Attempt a mixed practice question and correct it using course materials.\nDay 7 — Recall the key ideas from memory and plan the next topic.\n\nKeep sessions short and adapt this to your lecturer's deadlines and course outline.`;
  }

  if (/\b(note|notes|summary|summarize|summarise|revision sheet)\b/.test(normalized)) {
    return `Study notes: ${topic}\n\n1. Start with the course definition: write what ${topic} means in the terminology used by your lecturer.\n2. Purpose: explain what problem or question this concept helps you understand.\n3. Main ideas to review:\n${focus.join('\n')}\n4. Application: connect the definition to one worked example from your lecture, reading, lab, or assignment.\n5. Self-check: explain the concept from memory, then compare your explanation with the official material.\n\nCourse learning outcomes to keep in view:\n${objectives.length ? objectives.map((item) => `- ${item}`).join('\n') : '- Check the official course outline for the expected outcomes.'}\n\nThese are a guided note framework based on available course information, not a substitute for the official lecture notes.`;
  }

  if (/\b(hello|hi|hey|good morning|good afternoon)\b/.test(normalized) && normalized.length < 60) {
    return `Hi! I can help you work through ${courseTitle}, make revision notes, practise questions, summarize linked resources, or build a study plan. What topic or question are you stuck on?`;
  }

  return `Let's work through your question about ${topic} in ${courseTitle}.\n\nStart by stating the exact part that feels confusing. A reliable way to solve course questions is:\n1. Identify the command word or task (define, compare, calculate, explain, evaluate).\n2. Write the relevant course concept or rule in your own words.\n3. Apply it to the example or question, showing each reasoning step.\n4. Check the result against the course material and explain why it makes sense.\n\nCourse areas that may help:\n${focus.join('\n')}\n\n${recommended.length ? `Relevant linked materials:\n${resourceLines.join('\n')}` : resourceLines[0]}\n\nI can give more specific help if you paste a practice question without personal information. Local guidance uses the course information available in StudyLink; it is not a general-purpose live AI model.`;
}
