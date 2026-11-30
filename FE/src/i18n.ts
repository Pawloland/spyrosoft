export const translations = {
  en: {
    title: 'EV Smart Charger & UK Energy Mix',
    subtitle: 'Optimize your electric vehicle charging with UK green energy forecasts and charger reservations.',
    tabEnergy: 'Energy Mix & Best Window',
    tabReservations: 'Charger Reservations',
    tabCalendar: 'Calendar View',
    themeLight: 'Light Mode',
    themeDark: 'Dark Mode',
    langEn: 'English',
    langPl: 'Polski',
    footer: 'EV Smart Charger & UK Energy Mix Dashboard - Spyrosoft Recruits Assessment',
    notFoundTitle: 'Page not found',
    notFoundMessage: 'The page you are looking for does not exist.',
    backHome: 'Back to home',

    // Energy Mix
    energyMixTitle: 'UK Energy Mix (3-Day Forecast)',
    energyMixSubtitle: 'Average generation share and total clean energy (biomass, nuclear, hydro, wind, solar) for today, tomorrow, and the day after.',
    today: 'Today',
    tomorrow: 'Tomorrow',
    dayAfter: 'Day After Tomorrow',
    totalCleanShare: 'Total Clean Energy Share',
    slots: 'slots',
    loadingMix: 'Loading energy mix forecast...',
    errorLoadingMix: 'Failed to load energy mix forecast.',

    // Best Window
    bestWindowTitle: 'Find Best Charging Window',
    bestWindowSubtitle: 'Enter your required charging duration (1 to 6 hours) to find the cleanest window in the next 48 hours.',
    chargingDuration: 'Charging Duration (hours):',
    findWindowBtn: 'Find Best Window',
    finding: 'Finding...',
    bestWindowResult: 'Best Charging Window Found',
    startsAt: 'Starts At (UTC / Local):',
    endsAt: 'Ends At (UTC / Local):',
    avgCleanShare: 'Average Clean Share:',
    bookThisWindow: 'Book This Slot',

    // Reservations
    reservationsTitle: 'Charger Reservations',
    reservationsSubtitle: 'Book a charging slot at one of our stations and manage active bookings.',
    selectCharger: 'Select Charger:',
    startTime: 'Start Time (UTC):',
    duration: 'Duration (hours):',
    createReservation: 'Create Reservation',
    creating: 'Creating...',
    activeReservations: 'Active Reservations',
    noReservations: 'No reservations found.',
    charger: 'Charger',
    location: 'Location',
    timeRange: 'Time Range (UTC / Local)',
    actions: 'Actions',
    cancel: 'Cancel',
    cancelling: 'Cancelling...',
    notYourReservation: 'Not your reservation',

    // Calendar
    calendarTitle: 'Reservations Calendar View',
    calendarSubtitle: 'Overview of scheduled charging sessions across all chargers.',
    noBookingsForDay: 'No reservations scheduled for this day.',

    // Errors & Success
    successCreated: 'Reservation successfully created!',
    successCancelled: 'Reservation successfully cancelled.',
    errorConflict: 'Selected time slot for this charger is already reserved.',
    errorPast: 'Reservation cannot start in the past.',
    errorDuration: 'Duration must be between 1 and 6 hours.',
    errorGeneric: 'An unexpected error occurred. Please try again.',
    errorUnauthorized: 'Please log in to make or manage reservations.',

    // Auth
    login: 'Log In',
    register: 'Register',
    logout: 'Log Out',
    email: 'Email:',
    password: 'Password:',
    needAccount: 'Don\'t have an account? Register',
    haveAccount: 'Already have an account? Log In',
    deleteAccount: 'Delete Account',
    confirmDeleteAccount: 'Are you sure you want to delete your account? This action cannot be undone.',
    unauthorizedMsg: 'You must be logged in to create or cancel reservations.',
  },
  pl: {
    title: 'Inteligentne Ładowanie EV i Miks Energetyczny UK',
    subtitle: 'Zoptymalizuj ładowanie samochodu elektrycznego dzięki prognozom zielonej energii w Wielkiej Brytanii i rezerwacjom ładowarek.',
    tabEnergy: 'Miks Energetyczny i Okno',
    tabReservations: 'Rezerwacje Ładowarek',
    tabCalendar: 'Widok Kalendarza',
    themeLight: 'Tryb Jasny',
    themeDark: 'Tryb Ciemny',
    langEn: 'English',
    langPl: 'Polski',
    footer: 'Panel inteligentnych ładowarek EV i miksu energetycznego Wielkiej Brytanii - zadanie rekrutacyjne Spyrosoft',
    notFoundTitle: 'Nie znaleziono strony',
    notFoundMessage: 'Strona, której szukasz, nie istnieje.',
    backHome: 'Wróć na stronę główną',

    // Energy Mix
    energyMixTitle: 'Miks Energetyczny UK (Prognoza 3-dniowa)',
    energyMixSubtitle: 'Średni udział generacji oraz łączny udział czystej energii (biomasa, atom, hydro, wiatr, fotowoltaika) na dzisiaj, jutro i pojutrze.',
    today: 'Dzisiaj',
    tomorrow: 'Jutro',
    dayAfter: 'Pojutrze',
    totalCleanShare: 'Łączny udział czystej energii',
    slots: 'interwałów',
    loadingMix: 'Ładowanie prognozy miksu energetycznego...',
    errorLoadingMix: 'Nie udało się pobrać prognozy miksu energetycznego.',

    // Best Window
    bestWindowTitle: 'Znajdź Najlepsze Okno Ładowania',
    bestWindowSubtitle: 'Podaj wymagany czas ładowania (od 1 do 6 godzin), aby znaleźć najczystszy moment w ciągu najbliższych 48 godzin.',
    chargingDuration: 'Czas ładowania (godziny):',
    findWindowBtn: 'Znajdź Najlepsze Okno',
    finding: 'Szukanie...',
    bestWindowResult: 'Znaleziono Najlepsze Okno Ładowania',
    startsAt: 'Początek (UTC / Lokalny):',
    endsAt: 'Koniec (UTC / Lokalny):',
    avgCleanShare: 'Średni udział czystej energii:',
    bookThisWindow: 'Zarezerwuj ten termin',

    // Reservations
    reservationsTitle: 'Rezerwacje Ładowarek',
    reservationsSubtitle: 'Zarezerwuj gniazdo ładowania na jednej ze stacji i zarządzaj swoimi rezerwacjami.',
    selectCharger: 'Wybierz ładowarkę:',
    startTime: 'Czas rozpoczęcia (UTC):',
    duration: 'Czas trwania (godziny):',
    createReservation: 'Utwórz rezerwację',
    creating: 'Tworzenie...',
    activeReservations: 'Aktywne Rezerwacje',
    noReservations: 'Brak rezerwacji.',
    charger: 'Ładowarka',
    location: 'Lokalizacja',
    timeRange: 'Przedział czasowy (UTC / Lokalny)',
    actions: 'Akcje',
    cancel: 'Anuluj',
    cancelling: 'Anulowanie...',
    notYourReservation: 'Nie twoja rezerwacja',

    // Calendar
    calendarTitle: 'Kalendarz Rezerwacji',
    calendarSubtitle: 'Przegląd zaplanowanych sesji ładowania na wszystkich ładowarkach.',
    noBookingsForDay: 'Brak rezerwacji zaplanowanych na ten dzień.',

    // Errors & Success
    successCreated: 'Rezerwacja została pomyślnie utworzona!',
    successCancelled: 'Rezerwacja została anulowana.',
    errorConflict: 'Wybrany termin dla tej ładowarki jest już zajęty.',
    errorPast: 'Rezerwacja nie może zaczynać się w przeszłości.',
    errorDuration: 'Czas trwania musi wynosić od 1 do 6 godzin.',
    errorGeneric: 'Wystąpił nieoczekiwany błąd. Spróbuj ponownie.',
    errorUnauthorized: 'Zaloguj się, aby tworzyć i zarządzać rezerwacjami.',

    // Auth
    login: 'Zaloguj się',
    register: 'Zarejestruj się',
    logout: 'Wyloguj się',
    email: 'Email:',
    password: 'Hasło:',
    needAccount: 'Nie masz konta? Zarejestruj się',
    haveAccount: 'Masz już konto? Zaloguj się',
    deleteAccount: 'Usuń konto',
    confirmDeleteAccount: 'Czy na pewno chcesz usunąć swoje konto? Tej operacji nie można cofnąć.',
    unauthorizedMsg: 'Musisz być zalogowany, aby tworzyć lub anulować rezerwacje.',
  },
};

export type Language = 'en' | 'pl';

export const formatHoursLabel = (h: number, l: Language) => {
  if (l === 'pl') {
    if (h === 1) return '1 godzina';
    if (h >= 2 && h <= 4) return `${h} godziny`;
    return `${h} godzin`;
  }
  return `${h} ${h === 1 ? 'hour' : 'hours'}`;
};

export const fuelNames: Record<string, { en: string; pl: string }> = {
  biomass: { en: 'Biomass', pl: 'Biomasa' },
  nuclear: { en: 'Nuclear', pl: 'Atom (Jądrowa)' },
  hydro: { en: 'Hydro', pl: 'Wodna' },
  wind: { en: 'Wind', pl: 'Wiatr' },
  solar: { en: 'Solar', pl: 'Fotowoltaika' },
  gas: { en: 'Gas', pl: 'Gaz' },
  coal: { en: 'Coal', pl: 'Węgiel' },
  imports: { en: 'Imports', pl: 'Import' },
  other: { en: 'Other', pl: 'Inne' },
};

export function getFuelName(fuel: string, lang: Language): string {
  return fuelNames[fuel]?.[lang] || fuel;
}
