'use client';

import { useState, useSyncExternalStore, useRef } from 'react';
import { categories, shuffle, testQuestions, type Question, type OralQuestion } from '../lib/bank';
import { questions } from '../lib/questions';
import { oralQuestions } from '../lib/oral';

type Ratings = Record<string, boolean>;
type Progress = { short: Ratings; oral: Ratings };
const key = 'psychoquiz-progress-v1';
const empty = '{"short":{},"oral":{}}';
let fallback = empty;
let storageFailed = false;
function snapshot() {
  try { return storageFailed ? fallback : localStorage.getItem(key) ?? empty; }
  catch { return fallback; }
}
function subscribe(update: () => void) {
  window.addEventListener('storage', update);
  window.addEventListener(key, update);
  return () => {
    window.removeEventListener('storage', update);
    window.removeEventListener(key, update);
  };
}
function readProgress(raw: string): Progress {
  try {
    const data = JSON.parse(raw);
    return {
      short: Object.fromEntries(questions.filter(q => typeof data?.short?.[q.id] === 'boolean').map(q => [q.id, data.short[q.id]])),
      oral: Object.fromEntries(oralQuestions.filter(q => typeof data?.oral?.[q.id] === 'boolean').map(q => [q.id, data.oral[q.id]])),
    };
  } catch { return { short: {}, oral: {} }; }
}
function save(kind: keyof Progress, ratings: Ratings) {
  const data = readProgress(snapshot());
  Object.assign(data[kind], ratings);
  fallback = JSON.stringify(data);
  try { localStorage.setItem(key, fallback); storageFailed = false; }
  catch { storageFailed = true; }
  window.dispatchEvent(new Event(key));
}

type Session = {
  kind: 'learn' | 'test' | 'review';
  title: string;
  items: { question: Question; order: number[] }[];
  position: number;
  answers: Record<string, number>;
};
type View = 'home' | 'categories' | 'test' | 'review' | 'session' | 'results' | 'oral';
type OralRun = { question: OralQuestion; revealed: boolean; rating?: boolean; review: boolean };

const groups = categories.map((_, index) => questions.filter(q => q.category === index));
const sizes = [10, 20, 40];

function Sources({ slides }: { slides: number[] }) {
  return <span className="source">{slides.length === 1 ? 'Slajd' : 'Slajdy'} {slides.join(', ')}</span>;
}
function Explanation({ question, correct }: { question: Question; correct: boolean }) {
  return <div className={'feedback ' + (correct ? 'good' : 'bad')}>
    <strong>{correct ? 'Poprawna odpowiedź' : 'Błędna odpowiedź'}</strong>
    {!correct && <p><b>Poprawnie:</b> {question.options[0]}</p>}
    <p>{question.explanation}</p><Sources slides={question.slides} />
  </div>;
}

export default function Page() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => empty);
  const progress = readProgress(raw);
  const [view, setView] = useState<View>('home');
  const [session, setSession] = useState<Session | null>(null);
  const [oral, setOral] = useState<OralRun | null>(null);
  const heading = useRef<HTMLDivElement>(null);
  const wrong = questions.filter(q => progress.short[q.id] === false);
  const oralWrong = oralQuestions.filter(q => progress.oral[q.id] === false);
  const answered = Object.keys(progress.short).length;

  function navigate(next: View) {
    setView(next);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => heading.current?.querySelector('h1')?.focus({ preventScroll: true }));
  }
  function start(kind: Session['kind'], title: string, pool: Question[]) {
    setSession({
      kind, title, position: 0, answers: {},
      items: pool.map(question => ({ question, order: shuffle([0, 1, 2, 3]) })),
    });
    navigate('session');
  }
  function draw(pool: OralQuestion[], review: boolean) {
    const alternatives = pool.filter(q => q.id !== oral?.question.id);
    const question = shuffle(alternatives.length ? alternatives : pool)[0];
    if (!question) { navigate('review'); return; }
    setOral({ question, revealed: false, review });
    navigate('oral');
  }
  function rate(rating: boolean) {
    if (!oral) return;
    save('oral', { [oral.question.id]: rating });
    setOral({ ...oral, rating });
  }
  function answer(option: number) {
    if (!session) return;
    const { question } = session.items[session.position];
    if (session.answers[question.id] !== undefined) return;
    setSession({ ...session, answers: { ...session.answers, [question.id]: option } });
    if (session.kind !== 'test') save('short', { [question.id]: option === 0 });
  }
  function advance() {
    if (!session) return;
    if (session.position + 1 < session.items.length) {
      setSession({ ...session, position: session.position + 1 });
      navigate('session');
      return;
    }
    if (session.kind === 'test') {
      save('short', Object.fromEntries(Object.entries(session.answers).map(([id, option]) => [id, option === 0])));
    }
    navigate('results');
  }

  return <>
    <header className="top"><div className="wrap header-inner">
      <button className="brand" onClick={() => navigate('home')}><span className="brand-mark" aria-hidden="true">ψ</span> psychoQuiz</button>
      {view !== 'home' && <button className="quiet" onClick={() => navigate('home')}>Strona główna</button>}
    </div></header>
    <main className="wrap" ref={heading}>
      {view === 'home' && <>
        <section className="hero">
          <div className="hero-content">
            <h1 tabIndex={-1}>Historia<br />psychiatrii</h1>
            <p>Sprawdź, co pamiętasz z wykładu, albo przećwicz odpowiedź na głos przed zaliczeniem.</p>
            <button className="primary" onClick={() => navigate('categories')}>Ucz się kategoriami <span aria-hidden="true">→</span></button>
          </div>
          <div className="hero-art" aria-hidden="true"><i /><i /><i /><span>ψ</span></div>
        </section>
        <section className="dashboard" aria-label="Tryby nauki">
          <button className="tile oral-tile" onClick={() => draw(oralQuestions, false)}>
            <span className="tile-icon" aria-hidden="true">✦</span><strong>Wylosuj jak na zaliczeniu</strong>
            <span>40 treningowych pytań ustnych</span><span className="arrow" aria-hidden="true">↗</span>
          </button>
          <button className="tile" onClick={() => navigate('test')}>
            <span className="tile-icon" aria-hidden="true">✓</span><strong>Sprawdź się</strong>
            <span>Losowany test z całego wykładu</span><span className="arrow" aria-hidden="true">↗</span>
          </button>
          <button className="tile" onClick={() => navigate('review')}>
            <span className="tile-icon" aria-hidden="true">↻</span><strong>Powtórz błędy</strong>
            <span>{wrong.length + oralWrong.length} w kolejce</span><span className="arrow" aria-hidden="true">↗</span>
          </button>
        </section>
        <section className="home-progress"><div><strong>Twój postęp</strong><span>{answered} / {questions.length} rozwiązanych</span></div>
          <progress aria-label="Rozwiązane pytania" value={answered} max={questions.length} />
        </section>
      </>}
      {view === 'categories' && <>
        <h1 tabIndex={-1}>Ucz się kategoriami</h1>
        <div className="category-grid">{categories.map((name, i) => {
          const done = groups[i].filter(q => progress.short[q.id] !== undefined).length;
          const correct = groups[i].filter(q => progress.short[q.id] === true).length;
          return <button className="tile category" key={name} onClick={() => start('learn', name, shuffle(groups[i]))}>
            <strong>{name}</strong><span>{done} / {groups[i].length} rozwiązanych · {correct} poprawnie</span>
            <progress aria-label={'Postęp: ' + name} value={done} max={groups[i].length} />
          </button>;
        })}</div>
      </>}
      {view === 'test' && <>
        <h1 tabIndex={-1}>Sprawdź się</h1>
        <p>Wybierz długość testu. Wynik i wyjaśnienia zobaczysz po ostatniej odpowiedzi.</p>
        <div className="dashboard">{sizes.map(size => <button className="tile" key={size} onClick={() => start('test', 'Test z całego materiału', testQuestions(questions, size))}><strong>{size} pytań</strong><span>Wszystkie 9 kategorii</span></button>)}</div>
      </>}
      {view === 'review' && <>
        <h1 tabIndex={-1}>Powtórz błędy</h1>
        {wrong.length + oralWrong.length === 0 ? <div className="panel"><h2>Kolejka jest pusta</h2><p>Trafią tu pytania z błędną odpowiedzią i pytania ustne oznaczone do powtórki.</p><button className="primary" onClick={() => navigate('categories')}>Wybierz kategorię</button></div> :
          <div className="dashboard">
            {wrong.length > 0 && <button className="tile" onClick={() => start('review', 'Powtórka pytań krótkich', shuffle(wrong))}><strong>Pytania krótkie</strong><span>{wrong.length} w kolejce</span></button>}
            {oralWrong.length > 0 && <button className="tile" onClick={() => draw(oralWrong, true)}><strong>Pytania ustne</strong><span>{oralWrong.length} w kolejce</span></button>}
          </div>}
      </>}
      {view === 'session' && session && (() => {
        const { question, order } = session.items[session.position];
        const selected = session.answers[question.id];
        const feedback = selected !== undefined && session.kind !== 'test';
        return <section className="quiz" key={question.id}>
          <div className="session-meta"><span>{session.title}</span><b>{session.position + 1} / {session.items.length}</b></div>
          <progress aria-label="Postęp sesji" value={Object.keys(session.answers).length} max={session.items.length} />
          <h1 tabIndex={-1}>{question.prompt}</h1>
          <div className="options">{order.map((option, index) =>
            <button key={option} disabled={selected !== undefined} className={
              'option ' + (feedback && option === 0 ? 'good' : feedback && selected === option ? 'bad' : selected === option ? 'selected' : '')
            } onClick={() => answer(option)}>
              <span className="letter">{'ABCD'[index]}</span><span>{question.options[option]}</span>
            </button>
          )}</div>
          <div aria-live="polite">
            {feedback && <Explanation question={question} correct={selected === 0} />}
            {session.kind === 'test' && selected !== undefined && <p>Odpowiedź zapisana.</p>}
          </div>
          {selected !== undefined && <button className="primary next" onClick={advance}>{session.position + 1 === session.items.length ? 'Zobacz podsumowanie' : 'Następne pytanie'} <span aria-hidden="true">→</span></button>}
        </section>;
      })()}
      {view === 'results' && session && <>
        <div className="panel result">
          <h1 tabIndex={-1}>Podsumowanie</h1>
          <p className="score">{Object.values(session.answers).filter(a => a === 0).length} / {session.items.length}</p>
          <p>poprawnych odpowiedzi</p>
          <button className="primary" onClick={() => navigate(session.kind === 'test' ? 'test' : session.kind === 'review' ? 'review' : 'categories')}>{session.kind === 'test' ? 'Wybierz następny test' : session.kind === 'review' ? 'Wróć do kolejki' : 'Wróć do kategorii'}</button>
        </div>
        <section className="panel"><h2>Wynik według kategorii</h2><ul className="breakdown">{categories.map((name, i) => {
          const items = session.items.filter(({ question }) => question.category === i);
          return items.length > 0 && <li key={name}><span>{name}</span><b>{items.filter(({ question }) => session.answers[question.id] === 0).length} / {items.length}</b></li>;
        })}</ul></section>
        <section className="panel"><h2>Odpowiedzi i wyjaśnienia</h2>{session.items.map(({ question }) =>
          <details key={question.id}><summary><span className={session.answers[question.id] === 0 ? 'result-good' : 'result-bad'}>{session.answers[question.id] === 0 ? 'Poprawna' : 'Błędna'}</span> {question.prompt}</summary>
            <p><b>Twoja odpowiedź:</b> {question.options[session.answers[question.id]]}</p>
            <Explanation question={question} correct={session.answers[question.id] === 0} />
          </details>)}</section>
      </>}
      {view === 'oral' && oral && <section className="quiz" key={oral.question.id}>
        <div className="session-meta"><span>Pytanie ustne · pula treningowa</span></div>
        <h1 tabIndex={-1}>{oral.question.prompt}</h1>
        {!oral.revealed ? <><p>Odpowiedz na głos, a potem sprawdź, które elementy udało Ci się omówić.</p>
          <button className="primary" onClick={() => setOral({ ...oral, revealed: true })}>Odsłoń odpowiedź</button></> :
          <div className="panel">
            <h2>Modelowa wypowiedź</h2><p>{oral.question.model}</p><Sources slides={oral.question.slides} />
            <fieldset><legend>Co udało Ci się omówić?</legend>
              {oral.question.checklist.map(item => <label key={item}><input type="checkbox" /> {item}</label>)}
            </fieldset>
            <div className="actions">
              <button className="primary" aria-pressed={oral.rating === true} onClick={() => rate(true)}>Umiem</button>
              <button className="secondary" aria-pressed={oral.rating === false} onClick={() => rate(false)}>Do powtórki</button>
            </div>
            <div aria-live="polite">{oral.rating !== undefined && <p>{oral.rating ? 'Zapisano jako opanowane.' : 'Dodano do powtórki.'}</p>}</div>
          </div>}
        <button className="quiet next" onClick={() => draw(oral.review ? oralWrong : oralQuestions, oral.review)}>{oral.review && !oralWrong.length ? 'Wróć do kolejki' : 'Wylosuj następne'} <span aria-hidden="true">→</span></button>
      </section>}
    </main>
    <footer className="wrap footer">psychoQuiz <span>Postęp zapisuje się w tej przeglądarce.</span></footer>
  </>;
}
