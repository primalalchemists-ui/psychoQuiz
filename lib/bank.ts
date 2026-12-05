export const categories = [
  'Starożytność i średniowiecze',
  'Nowożytność i reformy opieki',
  'Szkoły francuska, niemiecka i polska',
  'Psychoanaliza i kierunki XX wieku',
  'Psychiatria, polityka i wojna',
  'Opieka otwarta i środowiskowa',
  'Leczenie psychiatryczne',
  'Badania mózgu i neuroobrazowanie',
  'Współczesna psychiatria i manifest Kandela',
] as const;

export const categorySlides = [
  [3,4,5,6,7,8,9,10,11,12], [13,14,15,16,17,18,19], [20,21,22,23,24,27],
  [25,26,27,28,29,30,31,32,33], [34,35,36,37,38,39], [40,41,42,53,54],
  [43,44,45,46,47,48,49], [50,51,52], [55,56,57],
];

export type Question = {
  id: string;
  category: number;
  slides: number[];
  prompt: string;
  options: string[];
  explanation: string;
};

export type OralQuestion = {
  id: string;
  slides: number[];
  prompt: string;
  model: string;
  checklist: string[];
};

export function shuffle<T>(values: readonly T[], random = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function testQuestions(questions: Question[], size: number, random = Math.random) {
  const pool = shuffle(questions, random);
  const representatives = shuffle(categories.map((_, category) =>
    pool.find(question => question.category === category)
  ).filter(question => question !== undefined), random).slice(0, size);
  const remaining = pool.filter(question => !representatives.includes(question));
  return shuffle([...representatives, ...remaining.slice(0, size - representatives.length)], random);
}
