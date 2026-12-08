# Version 0.3

2026-12-08. Git-tagg **v0.3**. Programversion 0.3, frontendpaket 0.3.0, beräkningsmotor 1.2.0.

## Prova versionen

1. Öppna `D:\kod\Tillskottsvattenvardering` och dubbelklicka på **Starta.cmd**.
2. Kontrollera att **0.3** visas bredvid programnamnet. Ladda om sidan om en äldre flik redan är öppen.
3. Välj **Mina projekt → Nytt projekt** för att se de nya startvärdena, eller öppna ett befintligt projekt.
4. Arbeta med delarna som är markerade i vänstermenyn. Ljusröda tomma fält behöver fyllas i; noll betyder ett faktiskt nollvärde.
5. Efter **Granska → Beräkna och visa resultat** finns **Exportera PDF-rapport** och **Exportera till Excel** under Resultat.

Nya standardvärden gäller nya projekt. Befintliga manuella värden och gamla körningar behålls. En gammal markering ”Inte aktuellt” på investeringsutgiften tas bort i det öppnade utkastet, eftersom investeringsuppgiften nu är obligatorisk. Den sparade revisionen ändras först när projektet sparas.

## Genomförd ändringslista

### Projekt och gemensam information

1. Fältet **Utredningsområde** har tagits bort från första sidan. Tidigare sparad områdestext bevaras i lagrade data och Excel-exporten.
2. Den långa inledande texten om min, max och mest troligt har tagits bort från första sidan.
3. Texten ”Nya projekts årtal är redigerbara startantaganden, inte uppgifter om ditt projekt” har tagits bort.
4. Startår för nya projekt är nästa kalenderår enligt svensk tid.
5. Slutår för nya projekt är startår + 100. Åren är fortsatt redigerbara.
6. Diskonteringsräntan börjar på **3,5 %**.
7. Informationen anger Trafikverkets rekommendation i ASEK 8.1 och förklarar dess ursprung i transportsektorn.
8. **Använd Trafikverkets ASEK 8.1** väljer den årsspecifika koldioxidvärderingen. När krysset tas bort används det redigerbara manuella värdet.
9. Kort information förklarar ASEK, prisnivån och antagandet att använda transportsektorns värdering i ett VA-projekt.
10. Texten om grundfilens historiska prisexempel har tagits bort från koldioxidinformationen.
11. Texten om att nya projekt börjar på 1 kr/kg CO2e har tagits bort. Det sparade manuella reservvärdet används endast när manuellt läge väljs.
12. Texten om år 0, årliga effekter och reproducerbart slumpfrö har tagits bort från normalvyn.
13. Formuleringen om bortval har kortats till ”inte aktuellt”.

### Nuläge

14. Rubriken **Volymer** har ersatts med **Årlig tillskottsvattenvolym**.
15. Motsvarande menyval heter **Volym**.
16. Reningstexten förklarar att värdet gäller avloppsreningsverkets kostnad för rening av tillskottsvatten.
17. Dubbleringen av texten om faktisk resursåtgång har tagits bort.
18. Nya projekt får automatiskt reningsverksstödets beräknade startvärden.
19. Osäkerheten förs över: P05, P50 och P95 visas, och den underliggande gammafördelningen används i huvudberäkningen.
20. Reningsverkets marginalvärden visas med högst en decimal. Full precision behålls i beräkningen.
21. Beräkningsstödet finns kvar för egna ändringar. Kopplade värden uppdateras när analysår eller ränta ändras; tidigare stöddata bevaras.
22. Källtext, startvärdesnotis, intervallinstruktion och utsläppsförklaring för **Klimatpåverkan rening** ligger under Information.
23. Källa och beskrivning för **Investering reningsverk – grundvattenpåverkan** ligger under Information.
24. Varningen om stora flödesförändringar och kvarstående ARV-granskning ligger ovanför grundvattenposten.
25. Vänstermenyn lyfter fram ofullständiga delar. Färdiga och bortvalda delar får en nedtonad stil och ligger längre ned, men går fortfarande att öppna.
26. Den långa texten om 100 % mindre byggnader har tagits bort från normalvyn.
27. Översvämningsstödet har fyra fria rader med återkomsttid och skadeantal. Minst två kompletta rader krävs. Tomma rader utelämnas; noll är ett giltigt skadeantal. Äldre kurvor med fler punkter visas och bevaras tills användaren uttryckligen väljer ett nytt fyraradsunderlag.
28. De fyra posterna för fysiska skador och övriga konsekvenser i små/stora byggnader är normalt hopfällda.
29. Bräddvolym beskrivs som **genomsnittlig bräddvolym per år**.
30. Källa- och kommentarsfält samt tillhörande text är borttagna för bräddvolym. Tidigare sparade uppgifter bevaras i dataexporten.
31. Intern och extern kostnad för bräddning är normalt hopfällda.

### Åtgärder och gemensam navigering

32. Den löpande förklaringen av automatisk snabb regnpåverkan och normalmeddelandet om summa 100 % har tagits bort. Felaktiga summor ger fortfarande ett tydligt fel.
33. Informationen om jämnt fördelade byggkostnader finns i fältinformationen.
34. Investeringsutgiften har ingen kryssruta för Inte aktuellt.
35. Saknade obligatoriska tal markeras ljusrött med text. Det gäller även beräkningsstöden. Valfria tomma intervall och bortvalda fält markeras inte som saknade.
36. **Total trafikkostnad under byggnation** visas i hela kronor. Beräkningen använder det oavrundade värdet.
37. **Efter åtgärd** heter nu **Övrigt** och ligger sist i åtgärdernas delmeny.
38. De tre posterna under Övrigt är normalt markerade Inte aktuellt i nya projekt.
39. Samma princip för ofullständiga uppgifter används i Nuläge och Åtgärder. Granska och Resultat har en meny med länkar till berörda indata.
40. Minskning av tillskottsvatten, källaröversvämningar och bräddning har dragreglage med färgad minskning, nuläge som 100 % och synkroniserad procentvisning. Reglagen använder mest troligt; intervall kontrolleras fortfarande mot nuläget.
41. Övriga kostnader i nuläget är normalt markerade Inte aktuellt i nya projekt.

### Resultat och export

42. **PDF-rapport:** A4 med omslag, projektnamn och beskrivning, datum/version, resultatjämförelse, diagram, P05/P50/P95, årsnetto, kostnads- och nyttoposter, antaganden, indata, källor och sidnummer.
43. **Excel-export:** elva flikar med sammanfattning/diagram, projekt, nuläge, åtgärdsparametrar, alternativ, årsresultat, resultatposter, beräkningsstöd, koldioxidvärdering, källor och samtliga sparade data. Även inaktiva alternativ, bortval, gamla dolda fält, intervall och stöddata följer med.

## Beräkningsval och källor

ASEK-värdena kommer från Trafikverkets [ASEK 8.1-kalkylbilaga, 4 maj 2026](https://bransch.trafikverket.se/contentassets/0e5777a6301e4134a6e8365fc20c0e0e/asek-8.1-kalkylbilaga-4-maj-2026.xlsx), tabell 14.1, **Koldioxidvärdering totalt, linjär**, i **2019 års penningvärde**. Den frysta tabellen finns i `backend/asek_8_1.json`; programmet behöver ingen internetanslutning vid beräkning.

Exempel: 2027 = 2,50504 kr/kg, 2030 = 2,92693 kr/kg, 2045 = 5,03638 kr/kg och 2065–2105 = 5,22 kr/kg. Före 2019 och efter 2105 använder programmet närmaste tabellvärde. Förlängningen är ett uttryckligt programantagande, eftersom standardperioden kan sträcka sig längre än tabellen. Den framgår i information och export.

Klimatkostnad beräknas för respektive utsläppsår, även under byggnation. Nuvärdena summerar därefter de diskonterade årsbeloppen. Årliga postsammanställningar använder analysens startår som referens och märks med detta. Övriga kostnader behöver anges i en jämförbar prisnivå.

ARV använder stödets ursprungliga scenariointerpolation och gammafördelning. P05/P95 behandlas inte som absoluta min/max i en ny PERT-fördelning. Kopplade flödeskomponenter använder samma slumpkvantiler, eftersom de kommer från samma investeringsmodell. En manuell ändring bryter kopplingen; äldre manuella/fasta värden omtolkas inte.

Översvämningsstödet behåller den befintliga riskintegrationen. Skadeantalet antas vara konstant bortom den största angivna återkomsttiden. Två punkter är tekniskt tillräckligt; vilket underlag som är representativt behöver bedömas i projektet.

Exporter utgår från **den valda oföränderliga resultatkörningen**, inte ett osparat formulär. Excel-filen innehåller sparade värden och är inte en ny beräkningsmotor. Gör ändringar och en ny beräkning i programmet innan ny export. Enskilda Monte Carlo-dragningar lagras inte av programmet och ingår därför inte; alla lagrade resultat och indata ingår.

## Verifiering

- **67 Python-tester godkända**, inklusive tidigare typfall samt nya kontroller av standardvärden, två/fyra regnrader, nollor, felaktiga kurvor, ARV-osäkerhet och inaktuella stödunderlag, årsspecifik klimatvärdering samt oföränderliga exporter.
- **TypeScript och produktionsbygge godkända.**
- Automatiserat Edge-test mot separat databas: nya standardvärden, ASEK/manuellt värde, ARV-intervall, obligatoriska fält, menystatus, hopfällda poster, fyra regnrader, reglage, klimat-/trafikstöd, beräkning, historik, PDF/Excel-nedladdning och 390 px skärmbredd. Inga JavaScript-fel.
- PDF-sidor granskade visuellt för syntetiska projekt. Ett utökat fall omfattar tre aktiva alternativ, osäkra värden, ARV och 101 kalenderår.
- Excel-kontroll: alla **8 017** typade datavärden i det utökade provet återfinns i exporten och stämmer med sparad körning inom numerisk skrivprecision. Elva flikar, diagramreferens och frånvaro av fel-/formelceller kontrollerade. Sammanfattning, projekt och indata även granskade visuellt.
- Databasschema 1 behålls. Utveckling och webbläsartester har gjorts mot separat arbetskopia och testdatabas.

Testbiblioteken ger tre befintliga utfasningsvarningar. Slutlig jämförelse mot ursprungsmodellen i Microsoft Excel och verksamhetsgranskning av ARV återstår; dessa är inte ersatta av versionskontrollerna ovan.

### Upprepa kontrollerna

Kör från projektmappen:

```powershell
.venv\Scripts\python.exe -m pytest -q
npm.cmd run build --prefix frontend
```

Webbläsartestet kräver Playwright för Node.js och Microsoft Edge. Använd en separat databas och port **8773**:

```powershell
$env:TSV_DATABASE = "$PWD\analysis\ui03-test.sqlite3"
.venv\Scripts\python.exe -m uvicorn backend.app:create_app --factory --host 127.0.0.1 --port 8773
```

Kör `node scripts/check_ui_v03.cjs` i en annan terminal där Playwright finns på modulsökvägen. Lokala testartefakter hamnar i `analysis/ui03` och ingår inte i Git. Stoppa testservern efteråt. Använd inte ordinarie projektdatabas för testerna.
