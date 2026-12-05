import type { Metadata } from 'next';
import './style.css';

export const metadata: Metadata = {
  title: 'psychoQuiz — Historia psychiatrii',
  description: 'Polski quiz do nauki historii psychiatrii oraz trening odpowiedzi ustnych.',
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pl"><body>{children}</body></html>;
}
