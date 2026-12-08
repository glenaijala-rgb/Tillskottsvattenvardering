# Börja använda programmet

## Starta

Öppna mappen `D:\kod\Tillskottsvattenvardering` och dubbelklicka på **Starta.cmd**. Programmet öppnas i webbläsaren. Det körs på din egen dator.

## Prova med ett enkelt exempel

1. Välj **Mina projekt** och sedan **Öppna syntetiskt typfall**.
2. Öppna **Granska** och välj **Beräkna och visa resultat**. Exemplet sparas som ett eget projekt.
3. På **Resultat** visas en sammanfattning. Öppna jämförelsetabell, diagram och detaljer vid behov.

Exemplet är testdata. Det är inte en värdering av ett verkligt område.

## Skapa ett eget projekt

En diskret bock i stegfliken betyder att uppgifterna klarar programmets inmatningskontroller. Bocken uppdateras när du ändrar underlaget; den är inte ett godkännande av källor eller antaganden. Granska får en bock efter en felfri granskning och Resultat när den valda beräkningen motsvarar dina aktuella indata.

1. Välj **Mina projekt → Nytt projekt**. Ange namn och analysförutsättningar i steg **Projekt**.
2. Fyll i **Nuläge**, en grupp i taget. Använd delmenyn eller **Nästa**. Välj **Inte aktuellt** vid områdesrubriken eller posten om den inte ingår. Tomma aktiva fält betyder att en uppgift saknas.
3. Ett fast värde anges bara i **Mest troligt**. Välj **Ange ett osäkerhetsintervall** för att visa **Min** och **Max**. Befintliga gränser visas automatiskt. För att återgå till ett fast värde behöver du själv tömma både min och max; att byta vy raderar inget.
4. Fyll i **Åtgärder**. Aktivera de alternativ du vill jämföra.
5. Välj **Beräkningsstöd** vid det aktuella fältet. Stödvärden förs över först när du väljer **Använd**. Läs fältets korta förklaring eller öppna **ⓘ Information**.
6. Välj **Spara projekt** när du vill spara arbetet, även om det inte är färdigt.
7. Öppna **Granska**. Klicka på ett fel för att komma till rätt uppgift. Granska även källor och bortval. Välj sedan **Beräkna och visa resultat**. Kontrollen använder samma regler som beräkningen och sparar inget på egen hand.

## Läs resultatet

Ett positivt **nettonuvärde** betyder att beräknade nyttor är större än kostnaderna. **P50** är medianen. **P05–P95** visar modellens osäkerhetsintervall under de antaganden du har matat in. **Annuitet** är ett motsvarande årligt belopp.

Byggkostnader fördelas över båda de angivna byggåren och alla år däremellan. Löpande nyttor börjar året efter färdigställandet. Belopp är utan moms, inflation och låneränta.

Varje beräkning sparas. Du kan välja en äldre körning högst upp på resultatsidan. Ändrade indata räknar inte automatiskt om gamla resultat. Välj **Exportera PDF-rapport** för en färdig rapport eller **Exportera till Excel** för alla sparade projektdata och resultat. Båda använder den valda körningens underlag. Senare ändringar i formuläret ändrar inte en äldre rapport. Excel-filen innehåller sparade värden; gör nya beräkningar i programmet.

## Behåll dina projekt

Öppna **Mina projekt** för projektlistan, arkivet och säkerhetskopiorna.

**Säkerhetskopiera** skapar en kopia i mappen `backups`. **Visa säkerhetskopior** låter dig välja en kopia och återställa den som nya projekt. Befintliga projekt skrivs inte över. Kopiera gärna färdiga säkerhetskopior till en annan disk.

**Kopiera sparat projekt** skapar ett självständigt projekt. Spara ändringar först om de ska följa med. **Arkivera** gömmer ett projekt från den vanliga listan. Kryssa i **Visa arkiverade** för att öppna eller återställa det.

Dina data finns i `data/projects.sqlite3`. Redigera inte databasfilen manuellt medan programmet körs. Att stänga webbläsarfliken stoppar inte servern. Spara arbetet och välj **Avsluta** i programmets lilla kontrollfönster.

## Spara och öppna analysfiler, nytt i 0.31

1. Välj **Spara analys som fil** i den övre raden. Välj var `.tsvanalys`-filen ska sparas. Även ofärdiga analyser kan sparas.
2. Spara också regelbundet med **Spara projekt**. Det behåller arbetet i programmets lokala databas.
3. Nästa gång väljer du **Öppna analys från fil**, antingen på startsidan eller under Mina projekt. Välj din `.tsvanalys`-fil.
4. Analysen öppnas som en egen kopia med alla tidigare körningar och känslighetstester. Befintliga projekt skrivs inte över.

Om webbläsaren använder nedladdning i stället för en spara-dialog: kontrollera att filen finns i Hämtade filer. PDF och Excel är rapporter; använd analysfilen för att fortsätta arbetet på en annan dator.

Vid projektbyte kan du välja **Spara fil och fortsätt**, **Spara lokalt och fortsätt**, **Fortsätt utan att spara** eller **Avbryt**. Fortsätt utan att spara kastar ändringar som inte sparats lokalt; redan sparade projekt och resultat finns kvar. Ett orört nytt projekt kan lämnas utan sparfråga. Webbläsaren varnar vid stängning med ändringar när den tillåter det. Ett osparat utkast kan återställas nästa gång i samma webbläsare via **Återställ utkast**. Använd ändå de vanliga sparknapparna regelbundet.

## Känslighetsanalys

1. Gör först en beräkning under **Granska**.
2. Öppna **6 Känslighetsanalys** efter Resultat.
3. Välj åtgärd och dra ett reglage, eller skriv ett exakt värde. Ursprungsvärdet är markerat på skalan och visas i text.
4. Jämför total kostnad, total nytta, totalt nettonuvärde och sannolikheten för positivt nettonuvärde. Ursprungligt värde, nytt värde och skillnad visas tillsammans.
5. Välj **Återställ till ursprungsvärden** för att börja om. Du kan även välja ett tidigare sparat test.
6. Välj **Exportera känslighetsrapport** för PDF eller **Skriv ut känslighetsanalys**. Spara hela analysen som fil för att ta med testerna.

100 % för en effekt betyder den ursprungliga minskningen, inte att hela problemet försvinner. Investeringsreglaget skalar investeringen; övriga åtgärdskostnader behålls. Ränta, koldioxidvärdering och horisont gäller samtliga aktiva alternativ. Grundberäkningen ändras inte.

## Nyttornas fördelning

Resultat visar nyttorna i diagram och som belopp, med färger för **VA-huvudman** och **Övriga samhället**. Växla mellan **Per nyttotyp** och **Per aktör**. Den numeriska tabellen finns alltid kvar. Öppna **Vad avser nyttan?** för korta förklaringar.

Under **Ändra fördelningen mellan aktörerna** kan du justera fördelningen. Fysiska översvämningsskador börjar med 50/50. Fastighetsägare och klimatnyttor ingår i Övriga samhället. Fördelningen ändrar inte den totala nyttan. Den sparas lokalt och följer med vid filexport och PDF-export.

Diagrammen använder förväntade nuvärden (medelvärden), så att delarna summerar rätt. Resultatöversikten visar median P50. Sannolikhet för positivt nettonuvärde är andelen simuleringar med ett nettonuvärde större än noll; förändringen i känslighetsanalysen anges i procentenheter.

## Kvarvarande verifiering

Appen är en första lokal version. Grundfilen innehåller fel som har dokumenterats och flera beräkningsregler har förtydligats. Läs `docs/VERIFIERING.md` och `docs/BESLUT_OCH_FRAGOR.md` innan resultat används som beslutsunderlag. Microsoft Excel-verifieringen och ARV-modellens verksamhetsmässiga granskning återstår.

## Hjälp direkt vid fälten

Reningsverksstödet finns vid grundvattenpåverkan under Rening och fyller i alla tre marginalvärden. Översvämningsstödet finns vid antal källaröversvämningar. Klimat- och trafikstöden finns vid respektive fält i den valda åtgärden.

Efter att du har använt ett stöd öppnar **Beräkningsstöd** de sparade indata igen. Ett manuellt ändrat resultat markeras som eget värde. Tidigare stöddata finns kvar. Ändringar i stödets formulär används först efter **Beräkna stödvärde** och **Använd**; spara sedan projektet. Stänger du stödet eller byter steg eller grupp innan dess lämnas utkastet bort.

Klimat- och trafikstödet hämtar ledningslängder från senast använda stöd för samma åtgärd. Ändrade längder behöver beräknas och användas i båda stöden. En uppmaning visas vid ett tidigare beräknat värde vars längder skiljer sig. Underlag delas inte mellan olika åtgärder.

## Rätta inmatningsfel

Om Beräkna hittar fel öppnas den del där första felet finns. Berörda fält får röd markering och feltext. Samma text visas när muspekaren hålls över fältet och är kopplad till fältet för skärmläsare. Flikar och åtgärder med fel märks med Fel. Markeringarna avser senaste kontrollen: rätta uppgifterna och öppna Granska igen. Där finns länkar direkt till felaktiga fält.

## Välj bort det som inte ingår

Små kryssrutor **Inte aktuellt** finns vid områdena Rening, Pumpning, Källaröversvämningar och Bräddning samt vid valbara enskilda poster. Bortvalda fält fälls ihop. Tidigare värden och stöddata bevaras och kommer tillbaka när du tar bort krysset.

Ett bortvalt område i nuläget gäller hela jämförelsen. Om källaröversvämningar eller bräddning inte ingår, utelämnas även motsvarande minskning i samtliga åtgärder. Enskilda bortval i en åtgärd gäller bara den åtgärden. Analysförutsättningar och volym tillskottsvatten behöver fortfarande anges.

Resultatet redovisar bortvalen under **Ingår inte i värderingen**, även i utskriftsunderlaget. De sparas med projektet och varje resultatkörning. Äldre projekt ändras inte automatiskt: tidigare nollor ligger kvar tills du väljer något annat.

## Startvärden och information

Nya projekt börjar nästa kalenderår, slutar 100 år senare och har **3,5 % diskonteringsränta**. **Använd Trafikverkets ASEK 8.1** är förvalt för koldioxidvärderingen och använder respektive utsläppsårs värde i 2019 års penningvärde. Ta bort krysset för att ange ett manuellt värde. Efter tabellens slutår 2105 behålls dess sista värde, 5,22 kr/kg, som programmets uttryckliga förlängningsantagande. Fält som har Göteborgsexempel i grundfilen fylls automatiskt med exemplets min-, trolig- och maxvärden. Startvärdena är redigerbara. Uppgifter utan exempel, exempelvis volym tillskottsvatten, behöver fortfarande fyllas i. Befintliga projekt och sparade resultat ändras inte.

Öppna **ⓘ Information** vid ett fält för fördjupning, källa och kommentar. Där visas också Göteborgsexemplets ursprungliga värden med enhet och cellrad i grundfilen samt om dina värden avviker. Exemplen är historiska och behöver bedömas för ditt område. Knappen för att kopiera exempelvärden har tagits bort.

**Slumpfrö** och **Simuleringar** finns under **Beräkningsinställningar** i Projekt. Inställningarna är normalt hopfällda och behöver oftast inte ändras. Andel mindre/större översvämmade byggnader finns under **Källaröversvämningar** och döljs tillsammans med området om det markeras Inte aktuellt.

### Fördelning av borttaget tillskottsvatten

Ange grundvattenpåverkan och trög regnpåverkan. Snabb regnpåverkan fylls automatiskt med resten upp till 100 %. De två inmatade andelarna får tillsammans vara högst 100 %. Vid fel blir andelsfälten och förklaringen röda; håll muspekaren över fälten för förklaringen. Markeringen försvinner när fördelningen är giltig.


## Nytt i version 0.3

Delar med saknade uppgifter lyfts fram i vänstermenyn. Färdiga och bortvalda delar är nedtonade men kan öppnas. **Övrigt** ligger sist under Åtgärder. Dess poster samt övriga kostnader i nuläget är normalt inte aktuella. Ta bort krysset om de ska ingå.

Reningsverkets marginalvärden fylls automatiskt från stödet i nya projekt. **P05, P50 och P95** är percentiler i dess gammafördelning. Hela osäkerheten följer med till beräkningen. Dessa gränser har därför en annan betydelse än manuella min/max. Ändrar du analysår eller ränta uppdateras kopplade ARV-värden. Öppna beräkningsstödet om du vill ändra dess egna antaganden.

Översvämningsstödet har **fyra rader**. Ange återkomsttid i år och antal översvämmade källare för **minst två regn**. Lämna övriga rader helt tomma. Noll betyder inga översvämningar. Skadeantal får inte minska när återkomsttiden ökar. Äldre sparade kurvor med fler punkter bevaras tills du själv väljer att börja med fyra nya rader.

Fysiska skador, övriga konsekvenser och kostnader för bräddning är normalt hopfällda. Klicka på rubriken för att visa dem. Inga sparade värden tas bort när du fäller ihop eller byter vy.

Under **Effekter** kan du skriva en minskning eller dra reglaget. Hela stapeln motsvarar nulägets mest troliga värde; den färgade delen visar minskningen. Procentsiffran uppdateras direkt. Eventuella osäkerhetsintervall kontrolleras fortfarande mot nuläget.

## Nytt i 0.3.2

Ange vid behov **Ansvarig person** vid projektnamnet. Namnet sparas med projektet och visas i rapporten för den valda körningen. Beräkna igen om ett nytt namn ska komma med i rapporten.

Under **Åtgärder → Effekter** anger du fördelningen av borttaget tillskottsvatten direkt efter minskningen. Mest troligt minskat tillskottsvatten avrundas till en decimal när du lämnar fältet.
