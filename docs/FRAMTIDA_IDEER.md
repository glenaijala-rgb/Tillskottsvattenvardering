# Framtida idéer för Tillskottsvattenvärdering

Datum: 2026-12-08  
Status: Idébank och diskussionsunderlag. Inte beslutad utvecklingsplan, kravspecifikation eller beställning.

## 1. Syfte och målbild

Utgångspunkten är den befintliga applikationen för samhällsekonomisk värdering av tillskottsvattenåtgärder. Potentialen är att utveckla den från en digital kostnadsnyttoanalys till ett bredare forskningsbaserat beslutsstöd för strategiskt tillskottsvattenarbete, med möjlighet att också göra mycket enkla analyser.

Fem centrala frågor:

- Var finns de största problemen med tillskottsvatten?
- Vad är problemen värda att åtgärda?
- Vilka åtgärder ger störst samhällsnytta?
- När är det bättre att utreda vidare än att genomföra en åtgärd?
- Har genomförda åtgärder gett den nytta vi förväntade oss?

Den samhällsekonomiska appen bör kunna använda resultat från andra analysverktyg utan att nödvändigtvis innehålla egen fullständig flödesanalys, GIS eller hydraulisk modellering.

## 2. Utgångsläge och forskningskoppling

Den ursprungliga idéskanningen utgick från version 0.2. Vid sparandet av detta dokument är version 0.3.2 aktuell enligt README och versionsdokumentationen. Appen har en kostnadsnyttoanalys med gemensamt nuläge och upp till tre alternativ, Monte Carlo-simulering, osäkerhetsintervall, stödberäkningar, projektlagring och historik. Den värderar bland annat rening, pumpning, bräddning, översvämningar, klimat och trafik.

I version 0.31 tillkom interaktiv känslighetsanalys för sju parametrar, sannolikheten för positivt nettonuvärde, redigerbar fördelning av nyttor mellan VA-huvudmannen och övriga samhället samt portabelt analysfilformat. Version 0.3.2 innehåller ytterligare användbarhetsförbättringar. Spår 3, 7 och 8 nedan behöver därför ses som vidareutveckling av redan delvis befintliga funktioner, inte helt nya funktioner.

### Anna Ohlin Salettis forskning

[Decision Support for Managing Infiltration and Inflow to Wastewater Systems](https://research.chalmers.se/publication/554851), Chalmers, 2026.

Fyra forskningsinriktningar som kan knytas till applikationen:

1. Riskbaserat beslutsstöd: identifiera problem, risker, konsekvenser och åtgärdsbehov; stödja hela beslutsprocessen.
2. Samhällsekonomisk kostnad för tillskottsvatten: värdera befintlig belastning även innan en viss åtgärd definierats.
3. Probabilistisk kostnadsnyttoanalys: värdera åtgärder och osäkerheter i deras konsekvenser. Detta är appens befintliga kärna.
4. Value of Information (VoI/VOIA): värdera nyttan av ytterligare information innan beslut fattas, i relation till undersökningskostnaden.

Relevanta arbeten att använda för fortsatt metodgranskning:
- Framework for Risk-Based Decision Support on Infiltration and Inflow to Wastewater Systems, Water 13(17), 2320 (2021).
- Cost to society from infiltration and inflow to wastewater systems, Water Research 229, 119505 (2023).
- Managing infiltration and inflow into wastewater systems: Assessing social gains by using probabilistic cost-benefit analysis, Water Research 300, 125958 (2026).
- VoI-studien i avhandlingen och relaterade examensarbeten. Exakta metoder och exempel behöver verifieras i originalpublikationerna innan en funktion specificeras.

## 3. Översiktlig omvärldsspaning

| Utveckling | Möjlig koppling till appen |
|---|---|
| EU:s omarbetade avloppsdirektiv 2024/3019 | Samhällsekonomisk prioritering i integrerade avloppsvattenplaner, bräddningsåtgärder och förebyggande insatser, inklusive blågröna lösningar. |
| Digitalisering och permanent flödesmätning | Löpande ekonomisk värdering med stöd av mätdata. |
| Digitala tvillingar och hydrauliska modeller | Översätta hydrauliska konsekvenser till ekonomisk nytta. |
| Klimatförändringar | Värdera framtida risker och förebyggande investeringar. |
| Stort förnyelsebehov i ledningsnäten | Samordna tillskottsvattenåtgärder med förnyelse. |
| Ökat fokus på samhällsekonomi | Prioritera utifrån samhällsnytta, inte bara tekniska nyckeltal. |
| Datadriven riskbedömning och AI | Identifiera utredningsbehov och kombinera informationskällor. |

Initiativ att följa upp: Svenskt Vatten Utvecklings TSV-KNA, nivå-till-flödesprojekt som Level to Flow inom Water Wise Societies, forskning om kombinerad ledningskonditions- och inläckageanalys samt examensarbeten om VoI för tillskottsvatten från privata fastigheter. Aktuella projektuppgifter, rapportnummer och specifika forskningsresultat behöver kontrolleras mot primärkällor. Denna översikt är inte en fullständig litteraturstudie.

## 4. Utvecklingsspår

Spåren är fristående idéer. Beskrivningarna avser potential och grovt innehåll, inte hur funktionerna ska implementeras. Numreringen bevaras för framtida hänvisningar.

### A. Förenkla och förbättra befintlig app

#### 1. Snabbvärdering av åtgärder
- Innehåll: första grova samhällsekonomiska analysen med få uppgifter. Möjliga analysnivåer är snabbvärdering, standardanalys och fördjupad analys.
- Potential: fler åtgärder kan värderas redan tidigt, innan fullständigt beslutsunderlag finns.
- Bedömd potential: mycket hög. Grov omfattning: liten.

#### 2. Åtgärdsbibliotek
- Innehåll: åtgärdstyper med typiska kostnader, effekter, livslängder och osäkerheter. Exempel är relining, separering, brunnstätning, bortkoppling av dräneringsvatten, åtgärder på privata fastigheter, magasinering och lokal bräddvattenrening.
- Potential: mindre arbete per analys och uppbyggnad av gemensam erfarenhetskunskap. Schabloner behöver lokalt och tidsmässigt sammanhang.
- Bedömd potential: hög. Grov omfattning: medel.

#### 3. Interaktiv värdering och scenarioanalys
- Innehåll: visa direkt hur lönsamheten förändras när exempelvis investeringskostnad, åtgärdseffekt, elpris, livslängd eller andra centrala antaganden ändras.
- Potential: ett aktivt diskussionsverktyg i projektmöten och workshops, inte bara en slutrapport.
- Status: delvis genomfört i version 0.31. Utred återstående scenariobehov och parametrar.
- Bedömd potential: hög. Ursprunglig grov omfattning: liten.

#### 4. Omvänd samhällsekonomisk kalkyl
- Innehåll: vad får en åtgärd maximalt kosta eller hur stor effekt krävs för att den ska bli lönsam? Ekonomisk brytpunkt med möjlighet att belysa osäkerhet.
- Potential: ekonomiska målbilder inför utredning, projektering och upphandling.
- Exempel: 300 000 kr/år i konstant nettonytta under 30 år med 3 % ränta motsvarar cirka 5,88 Mkr i nuvärde (utan andra kostnader, restvärden eller tidsförskjutningar). Detta är endast ett illustrativt exempel, inte Göteborgsdata.
- Bedömd potential: mycket hög. Grov omfattning: liten.

### B. Närmare koppling till forskningen

#### 5. Värdering av tillskottsvattnets kostnad i nuläget
- Innehåll: ekonomisk värdering av tillskottsvatten i olika delar av nätet utan att först definiera en åtgärd. Befintlig beräkningsmotor kan ge en del av underlaget.
- Potential: identifiera var problemen är ekonomiskt störst och prioritera utredningsresurser.
- Viktigt: total kostnad i nuläget är inte detsamma som den kostnad som kan undvikas med en realistisk åtgärd.
- Bedömd potential: mycket hög. Grov omfattning: liten till medel.

#### 6. Värdet av ytterligare information (VoI/VOIA)
- Innehåll: bedöma om ytterligare mätning, rökprovning, färgprovning, TV-inspektion eller hydraulisk modellering kan förbättra ett beslut tillräckligt för att motivera undersökningskostnaden. Jämföra att avstå, genomföra åtgärd direkt och utreda före beslut.
- Potential: bättre användning av utredningsbudgeten och färre onödiga undersökningar och felaktiga investeringar.
- Forskningskoppling: stark direkt koppling till avhandlingen och relaterade studier om privata fastigheter.
- Bedömd potential: mycket hög. Grov omfattning: medel till stor.

#### 7. Fördelning av kostnader och nyttor mellan aktörer
- Innehåll: tydliggöra vem som finansierar en åtgärd och vem som får nyttan, exempelvis Kretslopp och vatten, Gryaab, fastighetsägare, andra kommunala verksamheter och övriga samhället.
- Potential: identifiera samhällsekonomiskt lönsamma åtgärder som inte är ekonomiskt attraktiva för finansierande aktör, och underlätta diskussion om samfinansiering.
- Status: delvis genomfört i 0.31, där nyttorna kan fördelas mellan VA-huvudman och övriga samhället. Mer detaljerade aktörer och kostnadsfördelning är fortsatt idéer.
- Bedömd potential: hög. Grov omfattning: medel.

#### 8. Fördjupad osäkerhets- och känslighetsanalys
- Innehåll: visa vilka parametrar som driver resultatet, sannolikheten att olika alternativ är bäst och när ett beslut kan ändras. Belysa korrelationer och beroenden i indata.
- Potential: tydligare robusthet och bättre prioritering av uppgifter som behöver kvalitetssäkras.
- Status: delvis genomfört i 0.31, med reglage och sannolikhet för positivt nettonuvärde. Ytterligare global känslighetsanalys, beroenden och sannolikhet att vara bästa alternativ behöver bedömas separat.
- Bedömd potential: mycket hög. Grov omfattning: medel.

### C. Datadrivet tillskottsvattenarbete

#### 9. Koppling till flödesanalys och RDI/FRC
- Innehåll: använda fraktioneringsresultat från befintligt RDI/FRC-verktyg. Värdera olika typer av tillskottsvatten utifrån påverkan på nät, pumpstationer och reningsverk.
- Potential: gå från uppmätt flöde till samhällsekonomisk värdering med färre manuella steg.
- Bedömd potential: mycket hög. Grov omfattning: medel.

#### 10. Koppling till hydrauliska modeller och digitala tvillingar
- Innehåll: värdera modellberäknad minskad bräddning, färre källaröversvämningar, frigjord kapacitet och andra effekter av åtgärder.
- Potential: analys av följdeffekter i hela avloppssystemet, inte bara där åtgärden genomförs.
- Bedömd potential: mycket hög. Grov omfattning: stor.

#### 11. Kartbaserad prioritering
- Innehåll: geografisk presentation av tillskottsvattenmängder, kostnader, risker, åtgärdspotential och kunskapsluckor. Jämförelse mellan avrinningsområden.
- Potential: strategiskt planeringsunderlag för hela kommunen.
- Bedömd potential: hög. Grov omfattning: medel till stor.

#### 12. Effektuppföljning och erfarenhetsdatabas
- Innehåll: jämföra förväntad och faktisk teknisk och ekonomisk effekt efter genomförd åtgärd. Ta hänsyn till variationer i exempelvis nederbörd och grundvattennivå.
- Potential: varje genomfört projekt förbättrar underlaget för kommande investeringar och åtgärdsbiblioteket.
- Bedömd potential: mycket hög. Grov omfattning: medel till stor.

### D. Strategiskt beslutsstöd

#### 13. Optimering av hela investeringsportföljen
- Innehåll: bedöma bästa kombination av åtgärder inom en total investeringsbudget, inklusive samordningsvinster med ledningsförnyelse och andra byggprojekt. Exempelvis hur 100 Mkr kan fördelas för största samhällsnytta.
- Potential: bättre prioritering mellan projekt och geografiska områden.
- Bedömd potential: mycket hög. Grov omfattning: stor.

#### 14. Framtidsscenarier och klimatanpassning
- Innehåll: värdera åtgärder under olika klimat- och befolkningsscenarier, förändrade myndighetskrav, åldrande nät och framtida kapacitetsbehov. Värdera även nyttan av tidigareläggning eller senareläggning av investeringar.
- Potential: undvika investeringar som är optimala i dagens situation men otillräckliga på längre sikt.
- Bedömd potential: hög. Grov omfattning: medel till stor.

#### 15. Intelligent analysassistent
- Innehåll: uppmärksamma orimliga antaganden, saknade konsekvenser och kunskapsluckor, föreslå alternativa åtgärder, förklara analysresultat och stödja strukturerade expertbedömningar.
- Potential: göra samhällsekonomisk analys tillgänglig för fler utan att alla behöver vara metodexperter.
- Viktigt: förslag och antaganden måste vara transparenta och möjliga att granska.
- Bedömd potential: medel till hög. Grov omfattning: medel.

## 5. Tvärgående idé: Vad är en kubikmeter tillskottsvatten värd?

Samma volym kan ha helt olika konsekvenser beroende på flödeskomponent, plats och tidpunkt.

| Flödeskomponent | Typisk konsekvens |
|---|---|
| Grundvatteninläckage | Kontinuerlig hydraulisk belastning, pumpning och rening. |
| Trög regnpåverkan | Långvariga höga flöden, till exempel efter regn. |
| Snabb regnpåverkan | Flödestoppar, risk för överbelastning, bräddning och översvämning. |

Möjlighet: värdera nyttan av borttagen volym utifrån typ, plats, tidpunkt, belastning på nedströms anläggningar och recipientpåverkan. På sikt skulle det kunna ge ekonomiska värdekartor över avloppssystemet. Prioriteringen kan då utgå från värdet av att få bort vatten snarare än enbart mängden.

Ett värde per kubikmeter är inte en universell konstant. Marginalnyttan kan vara starkt icke-linjär vid kapacitetsgränser och bero på övriga planerade åtgärder.

## 6. Sammanhängande långsiktig målbild

Mätdata, GIS/nätdata och hydrauliska modeller ger underlag för teknisk analys (RDI/FRC, risker och hydrauliska konsekvenser). Tillskottsvattenvärdering omsätter dessa underlag i nulägesvärdering, kostnadsnyttoanalys, VoI, känslighetsanalys, framtidsscenarier och portföljanalys. Resultatet blir stöd för prioritering och investeringar. Effektuppföljning återför erfarenheter till både teknisk analys och ekonomiska antaganden.

Samverka med RDI/FRC, Trädet, pySew och befintliga hydrauliska modeller. Undvik att skapa en enda stor app som duplicerar andra verktygs funktioner.

## 7. Preliminär prioritering

Den ursprungliga kvalitativa prioriteringen, baserad på bedömd verksamhetsnytta, forskningskoppling och möjlighet att bygga vidare på befintligt arbete:

1. Snabbvärdering och omvänd kalkyl (spår 1 och 4).
2. Värdering av nuläget (spår 5).
3. Interaktiv känslighetsanalys (spår 3 och 8; redan delvis genomförd i 0.31).
4. Value of Information (spår 6).
5. Koppling till RDI/FRC (spår 9).

Ingen prioriteringsordning är beslutad. Omfattningsbedömningarna är grova, inte tid- eller kostnadsuppskattningar, och avser den ursprungliga idéskanningen.

## 8. Kritiska synpunkter

- **Metodkvalitet:** reningsverkets investeringsmodell, osäkerhetsfördelningar och kvarstående verifiering mot Microsoft Excel behöver hanteras innan appen används som slutligt investeringsunderlag. Se [verifiering](VERIFIERING.md) och [beslut och frågor](BESLUT_OCH_FRAGOR.md).
- **Falsk precision:** synliggör osäkerheter, kunskapsluckor och konsekvenser som inte har kunnat värderas. Mer avancerad statistik betyder inte automatiskt bättre beslut.
- **Dubbelräkning:** nyttor såsom minskat investeringsbehov på Gryaab får inte räknas flera gånger när områden och åtgärder kombineras. Samhällsekonomiska nyttor måste också skiljas från överföringar mellan aktörer.
- **Nollalternativet:** utan åtgärd förändras ändå klimat, bebyggelse, kapacitetsbehov och ledningarnas kondition.
- **Användbarhet:** en bred app riskerar att bli för omfattande. Behåll en enkel ingång med successivt fördjupade funktioner.
- **Underlag:** historiska schabloner, mätvärden och modeller behöver granskas och anpassas innan de används i beslut.

## 9. Avgränsning och fortsatt användning av idébanken

Den ursprungliga genomgången omfattade Git-dokumentation, parameterstruktur och centrala delar av beräkningsmotorn. Forsknings- och omvärldsdelen är preliminär, och avhandlingen behöver granskas i fulltext inför metodutveckling. Appen provkördes inte i idéskanningen. Vid sparandet kontrollerades även [version 0.31](VERSION_0.31.md) och [version 0.3.2](VERSION_0.3.2.md); redan delvis genomförda spår har markerats. Inga funktioner eller metodändringar beställs genom detta dokument.

Nya idéer kan läggas till här med datum, grovt innehåll, förväntad nytta, koppling till forskning och status. När en idé väljs för genomförande bör den få ett eget underlag. Behåll de övriga spåren som framtida möjligheter.
