# Version 0.3.2

Utgiven 2026-12-08. Versionen bygger vidare på 0.31 och innehåller de åtta överenskomna åtgärderna.

## Genomförd åtgärdslista

1. **Navigering i samma ordning.** Vänstermenyn, Nästa och Tillbaka använder samma fasta ordning. Markeringen för saknade uppgifter flyttar inte längre om menyn. Övrigt ligger sist.
2. **Två obligatoriska regnrader.** I stödet för källaröversvämningsrisk är två rader obligatoriska; övriga kan lämnas tomma. Två olika återkomsttider med skadeantal krävs. En påbörjad extra rad måste fyllas i helt.
3. **En decimal för källaröversvämningar.** Mest troligt antal per år och stödets årsantal visas med högst en decimal. Beräknade värden behåller sin fulla precision när man bara visar eller fokuserar fältet.
4. **Röd markering släpper.** Stödfälten är separerade från huvudfältets validering. Ifyllda fält blir inte röda för att huvudfältet ännu saknar ett överfört resultat. Detta gäller även klimat- och trafikstödet. Noll räknas som ett ifyllt värde.
5. **En decimal för minskat tillskottsvatten.** Mest troligt värde avrundas till högst en decimal när man lämnar inmatningsfältet. Dragreglaget använder samma precision.
6. **Fördelningen under Effekter.** Fördelning av borttaget tillskottsvatten ligger direkt efter minskningen, före övriga effekter. Andelarna avser den borttagna volymen. Snabb regnpåverkan räknas fortfarande ut från de två andra andelarna. Sparade värden bevaras.
7. **Ansvarig person.** Ett frivilligt namnfält finns vid projektnamnet. Det följer med vid lokalt sparande, kopiering och export/import av analysfil och visas i PDF, Excel och resultatutskrift. Rapporten använder ansvarig person från den valda sparade körningen. Beräkna igen om ett ändrat namn ska ingå i en ny rapport. Äldre projekt utan namnfält fungerar som tidigare.
8. **Lämna utan att spara.** Ett orört nytt projekt ger ingen sparfråga. Vid osparade ändringar finns Spara fil och fortsätt, Spara lokalt och fortsätt, Fortsätt utan att spara och Avbryt. Att fortsätta utan att spara kastar ändringar som inte sparats lokalt och rensar deras återställningskopia. Redan sparade projekt och resultat finns kvar.

Förslaget om Göteborgs Stads profil och logotyp är återkallat. PDF behåller sin befintliga grafiska profil.

## Testa ZIP-filen på en annan dator

1. Kopiera `Tillskottsvattenvardering-v0.3.2-Windows.zip` till en Windows-dator.
2. Högerklicka på filen och välj **Extrahera alla**. Använd en ny mapp där du har skrivrättighet.
3. Öppna den uppackade mappen och dubbelklicka på **Tillskottsvattenvardering.exe**.
4. Låt det lilla kontrollfönstret vara öppet. Programmet öppnas i webbläsaren.
5. Välj **Mina projekt → Nytt projekt**, eller **Öppna analys från fil** för en `.tsvanalys` som du vill prova.
6. Prova åtgärdspunkterna ovan. Spara ett projekt, avsluta programmet och öppna det igen för att kontrollera att projektet finns under Mina projekt.

Ingen separat installation av Python eller Node behövs. ZIP innehåller inga användarprojekt. Vid första starten skapas `data/projects.sqlite3` i den uppackade mappen. Spara analys som fil ger en flyttbar kopia; Spara projekt uppdaterar bara den lokala databasen. Flytta hela programmappen om du vill ta med den lokala databasen.

## Kompatibilitet

Beräkningsmotor 1.3.0, databasschema 2 och analysfilformat 1 är oförändrade. Äldre körningar och deras indata ändras inte. Normala tester och paketering använder separata testdatabaser.

Microsoft Excel-jämförelsen och ARV-metodens slutliga verksamhetsgranskning kvarstår från tidigare versioner. Programtesterna är ingen sådan metodvalidering.

## Bygga och kontrollera

Installera `requirements-lock.txt` och `requirements-build.txt` i en byggmiljö med Python 3.12 och fungerande Tcl/Tk. Bygg frontend med `npm ci` och `npm run build`. Kör Python-tester med `python -m pytest -q`.

`scripts/check_ui_v032.cjs` testar ändringarna i Edge mot en separat testdatabas. Playwright behövs för testet. Ställ `TSV_TEST_URL` till testserverns adress och valfritt `TSV_TEST_OUTPUT` till resultatmappen. Tidigare känslighets- och analysfilflöden testas med `scripts/check_ui_v031.cjs`.

Bygg Windows-paketet med `python -m PyInstaller --noconfirm portable.spec` och paketera med `python scripts/package_portable.py dist/Tillskottsvattenvardering leverans`. Paketeringen avvisar användardata, kontrollerar ZIP och verifierar varje fil med SHA-256. En befintlig leveransmapp skrivs inte över.

## Verifiering

- 84 Python-tester godkända. Ansvarig person kontrolleras genom lokalt sparande, filrundtur, äldre projekt utan namnfält samt PDF från oförändrade äldre körningar.
- TypeScript-kontroll och produktionsbygge godkända. De sista rapportändringarna kontrollerades även med sju riktade Python-tester.
- Edge-flödet för 0.3.2 godkänt: menyordning, två obligatoriska regnrader, ifyllda nollvärden, klimat- och trafikstöd, decimaler, flyttad fördelning, ansvarig person, sparande, återöppning, avbryt och lämna utan att spara. Även mobilbredd kontrollerad.
- Tidigare Edge-flöde för känslighet, aktörsfördelning, PDF, analysfiler och återställning godkänt. Båda flödena har körts mot fristående exe med separat databas.
- PDF-rapportens åtta sidor renderade och visuellt granskade. Ansvarig person finns på omslaget och den befintliga profilen är bevarad.
- Den ordinarie databasen är SHA-256-kontrollerad och oförändrad efter testerna.

Paketet har provats lokalt på Windows. Användarens andra dator har ännu inte provats.
