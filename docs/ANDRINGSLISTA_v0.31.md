# Ändringslista inför version 0.31

Uppdaterad: 2026-12-08.

Genomförd efter användarens klartecken 2026-12-08. Kraven nedan bevaras som underlag. Implementationsval och verifiering finns i VERSION_0.31.md.

## Ä01 Känslighetsanalys i en egen flik

Status: Genomförd i version 0.31.

### Placering

- Känslighetsanalys ska vara en separat flik med nummer **6**, direkt efter **Resultat**.
- Detta ersätter det tidigare layoutförslagets placering som en extra vy inne i resultatfliken.
- Analysen ska utgå från grundberäkningens värden. Grundberäkningen ska ligga kvar som jämförelse när parametrarna ändras.

### Parametrar och reglage

Följande parametrar ska kunna ändras med dragbara reglage och fält för exakta värden:

1. Diskonteringsränta.
2. Koldioxidvärdering.
3. Tidshorisont.
4. Åtgärdseffekt för tillskottsvatten.
5. Åtgärdseffekt för källaröversvämningar.
6. Åtgärdseffekt för bräddning.
7. Åtgärdskostnad.

Varje reglage ska tydligt visa ursprungsvärdet med en fast markering på skalan och en synlig etikett. Det ändrade värdet och skillnaden från ursprungsvärdet ska visas intill reglaget.

För åtgärdseffekter betyder 100 % den ursprungliga antagna minskningen, inte att hela problemet försvinner. Ursprunglig och ändrad effekt ska även visas i m³/år respektive antal/år. Exempel: om den ursprungliga minskningen är 100 000 m³/år innebär 80 % en minskning med 80 000 m³/år.

### Resultat och jämförelse

Resultaten ska räknas om utifrån de ändrade parametrarna. Följande fyra mått ska visas:

| Resultatmått | Jämförelse med grundberäkningen |
|---|---|
| Total kostnad | Ursprungligt belopp, nytt belopp och skillnad. |
| Total nytta | Ursprungligt belopp, nytt belopp och skillnad. |
| Totalt nettonuvärde | Ursprungligt belopp, nytt belopp och skillnad. |
| Sannolikhet för positivt nettonuvärde | Ursprunglig sannolikhet, ny sannolikhet och skillnad i procentenheter. |

Alla mått ska jämföras med samma grundberäkning. Samma definition och enhet ska användas för ursprungligt och nytt värde. Respektive beräknings tidshorisont och diskonteringsränta ska framgå, även när de har ändrats.

Exempel på sannolikhetsjämförelse: 60 % i grundberäkningen och 75 % efter ändring visas som **+15 procentenheter**.

### Utskriftsrapport

En rapport för känslighetsanalysen ska kunna skrivas ut och sparas som PDF. Den ska innehålla:

- Projekt, berörd åtgärd och vilken grundberäkning jämförelsen utgår från.
- Parametrarnas ursprungliga och ändrade värden, med enheter och tydlig markering av vad som ändrats.
- Samtliga fyra resultatmått ovan, med ursprungligt värde, nytt värde och skillnad.
- Sannolikheten för positivt nettonuvärde i både grundberäkningen och känslighetsanalysen.
- Analysperiod, diskonteringsränta och datum för beräkningen.

Rapporten ska återge den känslighetsanalys som visas och tydligt skilja den från grundberäkningen.

## Ä02 Sannolikhet för positivt nettonuvärde i ordinarie resultat och rapport

Status: Genomförd i version 0.31.

- Den vanliga fliken **Resultat** ska visa **Sannolikhet för positivt nettonuvärde** för varje redovisad åtgärd.
- Måttet ska också ingå i den ordinarie resultatrapporten vid utskrift och när rapporten sparas som PDF.
- Sannolikheten ska visas i procent och beräknas som andelen simuleringar där nettonuvärdet är större än noll. Ett nettonuvärde som är exakt noll räknas inte som positivt.
- Måttet ska hämtas från samma beräkning som övriga resultat i vyn eller rapporten. Ett positivt medianvärde ska inte ersätta beräkningen av sannolikhet.
- Sannolikheten beskriver modellens simulerade utfall under de angivna antagandena.
- I känslighetsanalysen ska måttet dessutom jämföras med grundberäkningen enligt Ä01.

## Ä03 Spara hela analysen i fil och öppna tidigare projekt

Status: Genomförd i version 0.31. Första steg för beständig lagring och senare databashantering.

### Spara och exportera

- Användaren ska kunna välja **Spara analys som fil** och få en fil som innehåller samtliga data som tillhör analysen.
- Filen ska kunna användas för att återöppna projektet och fortsätta arbeta efter att projektet eller programmet har stängts, även på en annan dator med en kompatibel programversion.
- Både färdiga analyser och ofullständiga utkast ska kunna sparas. Det ska inte krävas en genomförd beräkning för att spara arbetet.
- Analysfilen ska innehålla redigerbara analysdata. PDF-rapporten är en separat presentation av resultaten.

Följande ska följa med i analysfilen:

- Projektnamn, beskrivningar, anteckningar och övriga projektuppgifter.
- Samtliga indata, enheter, analysinställningar och uppgifter om nuläget.
- Samtliga åtgärdsalternativ, deras kostnader och effekter samt vilka alternativ och poster som är aktiva eller undantagna.
- Osäkerhetsintervall, fördelningar, beräkningsinställningar, antal simuleringar och slumpfrö.
- Underlag från beräkningshjälp och andra kopplade uppgifter som behövs för att återställa analysen. Nödvändigt underlag får inte enbart hänvisas till med en lokal filsökväg på den ursprungliga datorn.
- Sparade beräkningsresultat och körningar, inklusive sannolikhet för positivt nettonuvärde. Varje körnings ursprungliga indata ska bevaras tillsammans med dess resultat.
- Känslighetsanalysens ändrade parametrar, resultat och koppling till den grundberäkning som används som jämförelse.
- Versionsuppgifter och datum som behövs för att tolka analysen och dess beräkningar.

### Import och återöppning

- Vid **Skapa analys** ska det finnas ett tydligt val: **Ny analys** eller **Öppna analys från fil**.
- Importen ska återställa analysens uppgifter så att användaren kan granska resultaten och fortsätta redigera projektet.
- Sparade resultat ska kunna visas utan att en ny beräkning först krävs. En omräkning med en ny programversion ska inte tyst ersätta äldre resultat.
- Filens innehåll och formatversion ska kontrolleras innan analysen öppnas. Felaktiga filer eller format som inte stöds ska ge ett begripligt felmeddelande och lämna det pågående arbetet intakt.
- Import ska inte tyst skriva över ett annat projekt. Vid en konflikt ska analysen kunna öppnas som en separat kopia med bevarat ursprung.

### Bevara arbetet när projektet stängs

- En sparad analysfil ska finnas kvar efter stängning och kunna öppnas vid nästa användning.
- Användaren ska tydligt se om analysen har **Osparade ändringar** eller när den senast sparades till fil.
- Det ska finnas möjlighet att spara löpande under arbetet.
- När användaren stänger eller byter projekt med osparade ändringar ska programmet erbjuda att spara till fil eller avbryta stängningen. Även stängning av webbläsarfliken ska omfattas av ett skydd för osparade ändringar där webbläsaren tillåter det.
- Programmet får inte markera en analys som sparad om sparandet misslyckas. Att enbart ha uppgifterna i det öppna programmet räknas inte som att de är sparade till fil.

### Förberedelse för framtida databas

- Analysfilen ska ha en dokumenterad datastruktur och en egen formatversion, åtskild från appens och beräkningsmotorns versioner.
- Projekt, åtgärder, beräkningskörningar och känslighetsanalyser ska ha stabila identifierare och tydliga kopplingar till varandra.
- Analysdata och beräkningslogik ska hållas åtskilda från hur data sparas. Samma analys ska senare kunna läsas och sparas via en databas utan att användarens analys behöver göras om.
- Import av stödda äldre filversioner ska kunna uppgraderas kontrollerat. Originalfilen ska bevaras.
- Filbaserad lagring är första steget i detta krav. Befintlig databaslagring ska bevaras där den redan finns; filfunktionen ska kunna användas självständigt.

### Kontroll vid implementation

En analys med flera åtgärder, osäkra indata, sparade resultat och en känslighetsanalys ska exporteras. Programmet ska därefter stängas och filen öppnas i en ny session. Samtliga uppgifter och sparade resultat ska finnas kvar, och analysen ska gå att redigera och spara igen. Även ett ofullständigt utkast ska kunna sparas och återöppnas.

## Ä04 Tydligare namn och visuell fördelning av nyttor i resultatfliken

Status: Genomförd i version 0.31.

### Namn och beskrivningar

Nyttornas namn och tillhörande beskrivningar ska uppdateras enligt följande. Samma benämningar ska användas konsekvent i resultatfliken och rapporten.

| Nuvarande namn | Nytt namn | Aktörsgrupp |
|---|---|---|
| Rening, internt | Rening – drift och underhåll | VA-huvudman |
| Rening, klimat | Rening – klimat | Övriga samhället |
| Pumpning, internt | Pumpning – internt | VA-huvudman |
| Pumpning, klimat | Pumpning – klimat | Övriga samhället |
| Översvämning, fysiska skador | Översvämning – fysiska skador | Fördelas mellan de två grupperna enligt nedan. |
| Översvämning, övriga konsekvenser | Översvämning – lidande | Övriga samhället |
| Bräddning, internt | Bräddning – minskat behov av dagvattenrening | VA-huvudman |
| Bräddning, externt | Bräddning – förbättrad vattenmiljö | Övriga samhället |
| Minskad investering reningsverk | Minskad investering i reningsverk | VA-huvudman |

Beskrivningarna ska kort förklara vad nyttan avser. För bräddning ska skillnaden mellan minskat behov av dagvattenrening och nyttan för vattenmiljön framgå. Vattenmiljönyttan ska beskrivas som värderad utifrån samhällets betalningsvilja för minskad påverkan på vattenmiljön.

### Två aktörsgrupper

- **VA-huvudman**.
- **Övriga samhället**.

Fastighetsägare och klimatnyttor ska ingå i Övriga samhället, inte redovisas som ytterligare aktörsgrupper. Nyttotyp, exempelvis rening eller klimat, ska kunna särskiljas från aktörsgrupp.

Nyttan av minskade fysiska översvämningsskador ska som grundinställning fördelas med **50 % till VA-huvudman och 50 % till Övriga samhället**. Användaren ska kunna ändra fördelningen. Andelarna ska alltid summera till 100 %. Fördelningen flyttar nytta mellan aktörsgrupperna och ska inte ändra den totala nyttan eller räkna samma nytta två gånger.

### Visuell presentation med synliga siffror

Nyttornas fördelning i **Resultat** ska få en tydligare och mer tilltalande visuell presentation. Vyn ska innehålla diagram och en överblick över fördelningen, utöver den numeriska redovisningen.

Föreslagen utformning:

1. En översikt visar nyttan för **VA-huvudman** respektive **Övriga samhället**, med belopp och andel av den redovisade nyttan.
2. En gemensam uppdelad stapel visar hur nyttan fördelas mellan de två aktörsgrupperna.
3. Horisontella staplar visar respektive nyttokategori, med namn och belopp direkt intill stapeln. Fysiska översvämningsskador kan visas som en stapel uppdelad mellan aktörsgrupperna.
4. Användaren ska kunna växla mellan gruppering **Per nyttotyp** och **Per aktör**. Aktörsgrupperna ska ha två konsekventa färger, med textetiketter som gör fördelningen begriplig även utan färg.

Siffrorna ska alltid finnas med. Exakta belopp och enheter ska gå att läsa i en kompletterande numerisk redovisning, även om diagrammens etiketter använder avrundade belopp i exempelvis mnkr. Centrala värden ska vara synliga utan att användaren behöver föra muspekaren över diagrammet.

Diagram, belopp och andelar ska bygga på samma beräkningsunderlag och tydligt ange vad som redovisas, exempelvis nuvärde och median P50. Aktörsfördelningen får inte skapa en missvisande totalsumma genom att summera kategoriernas medianer som om de alltid motsvarade totalens median. Procentandelar ska bara visas när de är meningsfulla; negativa nyttor och nollsumma ska redovisas tydligt.

### Rapport och analysfil

- Diagrammen, benämningarna och de numeriska värdena ska kunna följa med i resultatrapporten vid utskrift och PDF-export.
- Aktörsindelningen och den valda fördelningen av fysiska översvämningsskador ska sparas i analysfilen och återställas vid import enligt Ä03.
- Befintliga nyttoposter som ännu inte har fått en beslutad aktörsindelning ska bevaras och tas upp i den fortsatta planeringen.

## Val som preciserades vid implementation

- Åtgärdskostnadsreglaget avser investeringen.
- Totalkostnad, totalnytta och nettonuvärde redovisas som nuvärden och median P50.
- Förnyelsebehov och övriga löpande kostnader har VA-huvudman som redigerbart grundantagande. Övriga nyttor har Övriga samhället.

## Fortsatt planering

Punkterna Ä01–Ä04 är genomförda. Nya ändringar kan läggas till som egna numrerade punkter inför kommande versioner.

