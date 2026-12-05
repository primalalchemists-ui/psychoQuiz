# psychoQuiz

Polska aplikacja do nauki historii psychiatrii w Next.js App Router i TypeScript. Obejmuje dziewięć kategorii, losowany test, 40 treningowych pytań ustnych i kolejkę powtórek. Ostatnie odpowiedzi i oceny zapisują się w pamięci lokalnej przeglądarki. Ukończony test aktualizuje postęp wszystkich pytań w sesji.

## Uruchomienie lokalne

Wymagany jest Node.js 22 lub nowszy oraz npm.

```sh
npm ci
npm run dev
```

Otwórz [localhost:3000](http://localhost:3000). Aby sprawdzić wersję produkcyjną, uruchom `npm run build`, a potem `npm start`.

## Weryfikacja

```sh
npm run lint
npm run typecheck
npm run build
npx playwright install chromium
npm test
```

Playwright uruchamia zbudowaną wersję produkcyjną i testuje widoki desktopowy oraz mobilny. Jeśli na urządzeniu jest dostępny Microsoft Edge, można ustawić `PLAYWRIGHT_CHANNEL=msedge`.

## Wdrożenie na Vercelu

W panelu Vercel wybierz **Add New → Project**, zaimportuj repozytorium `primalalchemists-ui/psychoQuiz` i wybierz **Deploy**. Ustawienia domyślne Next.js wystarczą. Zmienne środowiskowe, konta w aplikacji ani baza danych nie są wymagane. W **Settings → Deployment Protection** sprawdź dostęp dla gości, a następnie otwórz domenę produkcyjną w oknie prywatnym.

## Materiał

[Tabela pokrycia slajdów i notatki źródłowe](docs/pokrycie.md). Pytania ustne przygotowano na podstawie prezentacji jako materiał treningowy do samodzielnej oceny.
