# spyrosoft-codibly
## ⚡ EV Smart Charger


[Interaktywne demo - https://spyrosoft.onrender.com *](https://spyrosoft.onrender.com)

<sub> *) Demo aplikacji może wymagać chwili na załadowanie, ponieważ serwer www jest uruchamiany na żądanie i zamykany po chwili nieaktywności. Funkcje korzystające z bazy danych mogą być wolne, gdyż używany jest darmowy serwer SQL Supabase, podłączony przez dzielony z innymi spooler. Nie są to ograniczenia wynikające z architektury aplikacji, lecz z użycia darmowych zasobów chmurowych.</sub>

Aplikacja full-stack stworzona z myślą o kierowcach pojazdów elektrycznych. Umożliwia analizowanie krajowego miksu energetycznego Wielkiej Brytanii pod kątem intensywności emisji dwutlenku węgla, znajdowanie najczystszego przedziału czasowego do ładowania pojazdu oraz rezerwowanie i zarządzanie terminami ładowania.

## Architektura i stos technologiczny

- **Backend**: NestJS (TypeScript, Node.js) z natywnym klientem `pg`, połączonym z bazą danych PostgreSQL.
- **Frontend**: React (TypeScript, Vite), ikony Lucide oraz przejrzyste style CSS obsługujące tryb ciemny i jasny oraz lokalizację w języku angielskim i polskim.
- **Baza danych**: PostgreSQL 18 z rozszerzeniami `pg_cron`, `pldbgapi` oraz `btree_gist`, wykorzystywanym do definiowania ograniczeń wykluczających nakładające się rezerwacje.

---

## 💡 Główna logika systemu

### Buforowanie danych w bazie danych (dane dotyczące produkcji energii)

Carbon Intensity API zwraca dane dotyczące produkcji energii w 30-minutowych przedziałach czasowych. Przy każdym żądaniu oraz podczas uruchamiania aplikacji backend zapisuje lub aktualizuje te dane w lokalnej tabeli `generation_interval`, wykorzystując mechanizm UPSERT oparty na kluczach `from_time` i `to_time`.

Kolejne odczyty danych odbywają się już wyłącznie z lokalnej bazy danych. Eliminuje to konieczność wielokrotnego odpytywania zewnętrznego API oraz ogranicza ryzyko przekroczenia limitów zapytań i niedostępności usługi zewnętrznej.

Równoległa tabela `generation_prediction_history` przechowuje każdą kolejną wersję prognozy dla danego przedziału czasowego. Ponieważ API aktualizuje prognozy kilkukrotnie, zanim dany przedział stanie się rzeczywistością, tabela historii pozwala analizować zmiany prognoz w miarę zbliżania się terminu produkcji energii.

Schemat przepływu danych:

    Carbon Intensity API
           │
           │ fetchGenerationRange(from, to)
           ▼
    syncCurrentAndFutureData()
           │
           │ UPSERT przy konflikcie (from_time, to_time)
           ▼
    generation_interval          generation_prediction_history
    ┌──────────────────────┐     ┌───────────────────────────┐
    │ from_time            │     │ from_time                 │
    │ to_time              │     │ to_time                   │
    │ biomass ... wind     │     │ clean_perc                │
    │ clean_perc           │     │ generation_mix (JSONB)    │
    │ is_actual            │     │ is_actual                 │
    │ updated_at           │     │ recorded_at               │
    └──────────────────────┘     └───────────────────────────┘

Pole `is_actual` przyjmuje wartość `true`, gdy `to_time` danego przedziału znajduje się w przeszłości. Oznacza to, że zapisana wartość reprezentuje rzeczywistą produkcję energii, a nie prognozę.

### Obliczanie procentowego udziału czystej energii

Każdy 30-minutowy przedział czasowy zwracany przez API zawiera tablicę `generationmix` - po jednym wpisie dla każdego źródła energii, z polem `perc` określającym procentowy udział danego źródła w całkowitej produkcji energii.

Udział czystej energii dla danego przedziału obliczany jest jako suma wartości `perc` dla pięciu wyznaczonych źródeł czystej energii:

    clean_perc = biomass% + nuclear% + hydro% + wind% + solar%

W trzydniowym widoku panelu dane są grupowane według daty UTC, a następnie obliczana jest średnia dzienna dla każdego źródła energii:

    dailyFuelAvg(fuel) = Σ slot.fuel_perc / slotCount
    dailyCleanShare    = Σ slot.clean_perc / slotCount

### Przedziały ładowania i algorytm wyboru najlepszego okna

API udostępnia jeden przedział czasowy co 30 minut. Oznacza to, że:

- Ładowanie trwające 1 godzinę wymaga 2 kolejnych przedziałów.
- Ładowanie trwające 2 godziny wymaga 4 kolejnych przedziałów.
- Ładowanie trwające 3 godziny wymaga 6 kolejnych przedziałów.

Liczba wymaganych przedziałów obliczana jest według wzoru:

    slotsNeeded = durationHours × 2

Najlepszy przedział czasowy wybierany jest za pomocą liniowego algorytmu przesuwnego okna (sliding window), który analizuje wszystkie przyszłe przedziały czasowe:

    for i in 0 .. (totalSlots - slotsNeeded):
        windowAvg = Σ slots[i..i+slotsNeeded].clean_perc / slotsNeeded
        if windowAvg > maxAvg:
            maxAvg = windowAvg
            bestStart = i

Algorytm działa w czasie O(n).

Wynikiem jest ciągły przedział czasowy składający się z wymaganej liczby przedziałów, w którym średni udział czystej energii jest najwyższy.

Wynik zwracany jest w postaci następujących wartości:

- `startsAt` - data i godzina rozpoczęcia optymalnego przedziału.
- `endsAt` - data i godzina zakończenia optymalnego przedziału.
- `averageCleanShare` - średni udział czystej energii w wybranym przedziale.

Zapobieganie nakładaniu się rezerwacji jest realizowane na poziomie bazy danych za pomocą ograniczenia wykluczającego GIST w PostgreSQL, wykorzystującego zakres `tstzrange(starts_at, ends_at, '[)')`.

Dzięki temu dwie rezerwacje tej samej ładowarki nie mogą nakładać się na siebie w czasie.

---

## 🚀 Wdrożenie aplikacji na Render i Supabase

Poniższa instrukcja opisuje wdrożenie backendu (NestJS) i frontendu (statyczna kompilacja React/Vite) jako dwóch oddzielnych usług Render, z bazą danych hostowaną na Supabase.

### 1. Baza danych - Supabase

   W edytorze SQL Supabase lub za pomocą `psql` uruchom skompilowany skrypt startowy wygenerowany skryptem `DB/compile_sql_init.sh` - `DB/sql_init/main_compiled._sql_`

   Operacja utworzy wszystkie tabele, indeksy, dane początkowe, procedury składowane oraz zadanie `pg_cron`.

### 2. Backend + frontend - Render Web Service

1. Wypchnij katalog całe repozytorium do GitHuba.

2. W panelu Render utwórz nową usługę **New Web Service** i połącz ją z repozytorium.

3. Ustaw następujące parametry:

   - **Root Directory**: `/`
   - **Build Command**: `cd FE && npm install && npm run build && cd ../BE && npm install && npm run build`
   - **Start Command**: `cd BE && npm run start:prod`

4. Dodaj poniższe zmienne środowiskowe w panelu Render:

   | Zmienna | Wartość |
   |---|---|
   | `CARBON_INTENSITY_API_URL` | `https://api.carbonintensity.org.uk` |
   | `FRONTEND_URL` | Adres URL tego projektu web service |
   | `PGPORT` | `5432` (lub port poolera Supabase) |
   | `PORT` | `3000` |
   | `POSTGRES_DB` | Nazwa bazy danych Supabase |
   | `POSTGRES_HOST` | Host bazy danych Supabase |
   | `POSTGRES_PASSWORD` | Hasło bazy danych Supabase |
   | `POSTGRES_USER` | Użytkownik bazy danych Supabase |
   | `PUBLIC_DIR` | `../FE/dist` |
   | `SESSION_EXPIRY_DAYS` | `7` |

5. Wdróż usługę.

   Adres URL backendu będzie miał postać:

       https://YOUR-BACKEND.onrender.com


> **Uwaga dotycząca ciasteczek:** Ciasteczka sesyjne wykorzystują ustawienia `HttpOnly`, `SameSite=Strict` oraz `Secure`. Render zapewnia obsługę HTTPS domyślnie.

---

## Pierwsze uruchomienie i środowisko lokalne

### Wymagania wstępne

- Docker
- Docker Compose

### Instrukcja konfiguracji

1. Zmień nazwę pliku `.env.template` na `.env`.

2. Zbuduj obrazy Dockera:

       docker compose build

3. Uruchom wszystkie usługi (PostgreSQL, pgAdmin, Backend, Frontend):

       docker compose up -d

4. Uruchom serwery deweloperskie:

       docker compose up node_frontend_dev node_backend_dev -d

5. Otwórz aplikację:

   - Frontend: `https://127.0.0.2:5173` (HTTPS z wykorzystaniem lokalnego certyfikatu SSL generowanego przez `vite-plugin-mkcert`).
   - Backend API: `http://127.0.0.1:3000/api`
   - pgAdmin: `http://127.0.0.3:5050`

---

## Uruchamianie testów

Wszystkie testy są uruchamiane wewnątrz kontenerów Dockera - nie ma potrzeby instalowania Node.js lokalnie.

### Testy backendu (NestJS / Vitest)

Testy obejmują:

- `EnergyService` - średnie wartości miksu energetycznego z trzech dni oraz wybór najlepszego przedziału czasowego do ładowania.
- `ReservationsService` - walidację rezerwacji, weryfikację właściciela oraz wykrywanie nakładających się rezerwacji.
- `AuthService` - hashowanie haseł, walidację sesji oraz zasady rejestracji użytkowników.

Uruchomienie testów:

    docker compose run --rm -u "$(id -u):$(id -g)" node_backend_base npm test

### Testy frontendu (Vitest + Testing Library)

Testy obejmują:

- Funkcje i18n: `formatHoursLabel`, `getFuelName`.
- Narzędzia do obsługi dat w API: `formatUtcToLocal`.
- Komponent `Header`: nawigację między zakładkami, przełączanie języka oraz obsługę stanu zalogowania użytkownika.

Uruchomienie testów:

    docker compose run --rm -u "$(id -u):$(id -g)" node_frontend_base npm test

### Założenia dotyczące pokrycia testami

- **Backend**: Główna logika biznesowa jest testowana niezależnie z wykorzystaniem mocków zapytań `DatabaseService`. Najważniejsze obszary testów to wykrywanie konfliktów rezerwacji, cykl życia sesji (wygaśnięcie i własność) oraz algorytm przesuwnego okna służący do wyszukiwania najczystszego przedziału czasowego do ładowania.

- **Frontend**: Testy koncentrują się na warstwie i18n, która obsługuje oba języki i musi pozostać spójna, oraz na komponencie `Header`, odpowiedzialnym za stan uwierzytelnienia i nawigację w całej aplikacji. Funkcje pobierające dane z API nie są powielane w testach jednostkowych, ponieważ są prostymi opakowaniami i lepiej sprawdzają się w testach integracyjnych.

---

## Instalowanie zależności

Instalacja pakietów backendu:

    docker compose run --rm -u "$(id -u):$(id -g)" node_backend_base npm install

Instalacja pakietów frontendu:

    docker compose run --rm -u "$(id -u):$(id -g)" node_frontend_base npm install

---

## Kluczowe decyzje projektowe

1. **Ograniczenia wykluczające w bazie danych (`btree_gist` + `tstzrange`)**: Nakładające się rezerwacje tej samej ładowarki są blokowane na poziomie bazy danych za pomocą ograniczenia wykluczającego GIST. Zapewnia to wysoką integralność danych oraz bezpieczeństwo przy równoczesnym wykonywaniu operacji.

2. **Procedury składowane do zarządzania sesjami**: Tworzenie sesji, jej walidacja (z mechanizmem odnawiania czasu wygaśnięcia) oraz usuwanie są realizowane za pomocą procedur składowanych PostgreSQL (`create_session`, `check_session`, `delete_session`). Rozszerzenie `pg_cron` automatycznie usuwa wygasłe sesje co godzinę.

3. **Obsługa dat i czasu w standardzie UTC**: Wszystkie znaczniki czasu są przechowywane i przetwarzane w standardzie UTC w całym backendzie i API. Konwersja na czas lokalny odbywa się wyłącznie po stronie przeglądarki.

4. **Definicja czystej energii**: Udział czystej energii obliczany jest jako suma udziałów w produkcji energii z następujących źródeł: `biomass` (biomasa), `nuclear` (energia jądrowa), `hydro` (energia wodna), `wind` (energia wiatrowa) oraz `solar` (energia słoneczna).

5. **Pamięć podręczna danych o produkcji energii**: Dane z zewnętrznego interfejsu Carbon Intensity API są synchronizowane z lokalną tabelą `generation_interval` przy każdym żądaniu oraz podczas uruchamiania aplikacji. Tabela `generation_prediction_history` przechowuje historię zmian prognoz aż do momentu zapisania rzeczywistych wartości.

6. **Kody błędów**: Backend zgłasza ustrukturyzowane wyjątki `ApiException` zawierające konkretne kody błędów (np. `CHARGER_ALREADY_RESERVED`, `INVALID_DURATION`, `START_TIME_IN_PAST`). Dzięki temu frontend może wyświetlać odpowiednie komunikaty w języku angielskim lub polskim.

7. **Bezpieczne ciasteczko sesyjne**: Tokeny sesji są przechowywane w ciasteczkach z ustawieniami `httpOnly`, `secure: true` oraz `sameSite: strict`. Serwer deweloperski korzysta z HTTPS dzięki `vite-plugin-mkcert`.

---

## Zaimplementowane dodatkowe funkcjonalności

- **Przełączanie motywu ciemnego i jasnego**: Umożliwia zmianę motywu na podstawie preferencji użytkownika lub ustawień systemowych.
- **Obsługa dwóch języków (EN / PL)**: Automatyczne wykrywanie języka przeglądarki (domyślnie polski, jeśli przeglądarka jest ustawiona na język polski, w przeciwnym razie angielski) oraz możliwość ręcznej zmiany języka. Nazwy źródeł energii, oznaczenia godzin i wszystkie teksty interfejsu są tłumaczone.
- **Routing frontendu z React Router**: Zakładki odpowiadają rzeczywistym ścieżkom URL (`/`, `/reservations`, `/calendar`, `/login`, `/register`, `/logout`).
- **Widok kalendarza i harmonogramu**: Wizualna oś czasu prezentująca zaplanowane sesje ładowania dla każdej ładowarki w wybranym dniu.
- **Automatyczne uzupełnianie formularza na podstawie optymalnego przedziału czasowego**: Kliknięcie przycisku "Zarezerwuj ten termin" na stronie z miksem energetycznym automatycznie uzupełnia formularz rezerwacji odpowiednią godziną rozpoczęcia i czasem trwania ładowania.
- **Responsywny układ**: Minimalna obsługiwana szerokość ekranu wynosi 200 px, bez poziomego przewijania. Elementy sterujące i zakładki nawigacyjne układają się pionowo na wąskich ekranach.
- **Śledzenie historii prognoz produkcji energii**: Wartości prognozowane są przechowywane wraz z późniejszymi wartościami rzeczywistymi, co umożliwia analizowanie historycznych odchyleń prognoz.