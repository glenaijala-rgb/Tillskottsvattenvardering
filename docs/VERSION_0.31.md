# Version 0.31

Datum: 2026-12-08. Genomför de fyra punkterna i [ändringslistan](ANDRINGSLISTA_v0.31.md).

## Känslighetsanalys, steg 6

Efter Resultat finns en egen flik med reglage och exakta inmatningsfält för ränta, koldioxidvärdering, tidshorisont, tre åtgärdseffekter och investering. Ursprunget visas med etikett och fast markering på varje skala. Ursprung, nytt värde och skillnad visas även i faktiska enheter.

100 % betyder den ursprungliga antagna minskningen eller investeringen. Hela min/trolig/max-intervallet skalas tillsammans. Fysiskt orimliga reduktioner stoppas. Bortvalda effekter och effekter med noll som ursprung kan inte skapas med en multiplikator; ändra i så fall grundindata och beräkna ett nytt resultat.

Reglagen utgår från en sparad, oförändrad körning. De ändrar inte projektets grundindata. Alla aktiva alternativ räknas om med samma antal simuleringar och slumpfrö; effekt- och investeringsreglagen gäller vald åtgärd. ASEK-kurvan skalas lika mycket alla år. Kopplade ARV-parametrar räknas om vid ändrad ränta eller horisont. Byggår och kopplat investeringsår måste rymmas.

Resultat: total kostnad, total nytta och totalt nettonuvärde, samtliga nuvärden och median P50, samt sannolikheten för strikt positivt nettonuvärde. Sannolikhetens skillnad anges i procentenheter. Separat PDF innehåller ursprung/jämförelse, ändrade antaganden, diagram och underlag. Sparade tester kan väljas igen.

## Resultat och nyttor

Sannolikheten visas i vanliga resultatkort, jämförelsetabell och rapport. Nyttornas fördelning har två aktörsfärger, belopp, procentandelar, kategoristaplar, gruppering per aktör och numerisk tabell. Alla efterfrågade benämningar är uppdaterade. Förbättringen från 0.3.1 bevaras: nyttorna sorteras från störst till minst, nu efter de redovisade medelvärdena, även i PDF.

VA-huvudman och Övriga samhället är de enda aktörsgrupperna. Fastighetsägare och klimat ingår i Övriga samhället. Fysiska skador har 50/50 som grundantagande och kan fördelas om. Alla andelar är redigerbara och sparas med körningens redovisningsinställningar. De ändrar ingen totalnytta eller själva beräkningsresultatet.

Aktörsfördelningen använder medelvärden av nuvärden så att summan av delarna motsvarar totalen. Den är tydligt skild från P50 i resultatöversikten. Äldre körningar saknar dessa medelvärden och visar sina tidigare kategorivärden; en ny beräkning ger aktörsdiagram.

## Spara, flytta och återöppna

Spara analys som fil skapar en `.tsvanalys` med hela projektets utkast, revisioner, osäkerheter, stöddata, resultat, känslighetstester och aktörsfördelning. Import validerar filen och öppnar en egen kopia med nya lokala projekt-/körnings-ID:n och bevarad ursprungskoppling. Gamla resultat visas utan omräkning. PDF och Excel ersätter inte analysfilen.

Programmet har kvar SQLite-lagringen. Vid projektbyte kan ändringar sparas till fil eller lokalt. Webbläsaren varnar vid stängning med ändringar, där den tillåter det, och ett lokalt återställningsutkast kan återtas efter omstart. Återställningskopian förutsätter samma webbläsarprofil och adress; spara regelbundet till fil.

Filformat 1 dokumenteras i [ANALYSFIL.md](ANALYSFIL.md). Databasschema 2 migreras automatiskt från 1 med backup först. Det fristående programmet lagrar data bredvid exe-filen. Distributions-ZIP innehåller inga användarprojekt.

## Implementationsval

- Åtgärdskostnad avser investeringen, enligt tidigare layoutförslag. Övriga kostnader följer grundindata och respektive analysperiod.
- Resultatjämförelsens belopp är nuvärden och P50.
- Förnyelsebehov och övriga löpande kostnadsbesparingar tillhör VA-huvudman som redigerbart grundantagande. Övriga nyttor tillhör Övriga samhället som redigerbart grundantagande.
- Filens gräns är 30 MB. Inget beroende av en specifik databassökväg eller externa tjänster.

## Verifiering

- 78 Python-tester: tidigare beräkningsregler, standardvärden, API, snapshotbundna exporter, känslighet, ASEK-skalning, kopplad ARV, aktörssummor, sannolikhet, filrundtur, felaktiga filer, återstart och migreringsbackup.
- TypeScript-kontroll och produktionsbygge med Vite.
- Automatiserat Edge-test: sju reglage, omräkning, ursprungsmarkeringar, oförändrad grundkörning, aktörsbyte, sparad andel, PDF, filnedladdning, avbruten spara-dialog, filimport, återställda reglage, mobilbredd, utkast efter omladdning och skydd vid projektbyte.
- `scripts/check_ui_v031.cjs` körs mot en separat testdatabas. Testdata och granskningsbilder ligger utanför Git under `analysis/ui031`.
- Samma Edge-flöde har körts mot den byggda exe-filen. PDF-rapporter har renderats och granskats visuellt. ZIP-paketets filer verifieras med SHA-256. En helt ren Windows-dator har inte provats.

Microsoft Excel-jämförelsen och ARV-metodens slutliga verksamhetsgranskning kvarstår från tidigare versioner. Programtesterna utgör ingen sådan metodvalidering.

## Bygga Windows-paketet igen

Bygg frontend med `npm ci` och `npm run build`. Installera `requirements-lock.txt` och `requirements-build.txt` i en byggmiljö med Python 3.12 och fungerande Tcl/Tk. Kör `python -m PyInstaller --noconfirm portable.spec` och därefter `python scripts/package_portable.py dist/Tillskottsvattenvardering leverans`. Paketeringen stoppar om målmappen redan finns eller om byggmappen innehåller användardata, och verifierar varje fil i ZIP med SHA-256.
