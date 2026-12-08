// Run only against an isolated test database or an extracted test ZIP.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const out = path.resolve(process.env.TSV_TEST_OUTPUT || 'analysis/ui032');
fs.mkdirSync(out, {recursive:true});
(async () => {
  const browser = await chromium.launch({channel:'msedge', headless:true});
  const page = await browser.newPage({viewport:{width:1440,height:1100},acceptDownloads:true});
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  const baseURL = process.env.TSV_TEST_URL || 'http://127.0.0.1:8778';
  const button = name => page.getByRole('button',{name,exact:true});
  const field = name => page.getByRole('textbox',{name,exact:true});
  const step = name => page.getByRole('navigation',{name:'Projektets delar'}).getByRole('button',{name:new RegExp(name)});
  const nav = () => page.getByRole('navigation',{name:'Delar i aktuellt steg'});
  const group = name => nav().getByRole('button',{name:new RegExp('^'+name)});
  const dialog = () => page.getByRole('dialog',{name:'Spara innan du lämnar?'});
  const request = async (url,data) => {
    const r = data ? await page.request.post(baseURL+'/api'+url,{data}) : await page.request.get(baseURL+'/api'+url);
    assert.equal(r.status(),200,await r.text()); return r.json();
  };
  const isRed = async input => input.evaluate(el => ['rgb(255, 240, 237)','rgb(255, 245, 243)'].includes(getComputedStyle(el).backgroundColor));
  const saveLocal = async () => {
    const response=page.waitForResponse(r=>/\/api\/projects(?:\/[^/]+)?$/.test(r.url()) && ['POST','PUT'].includes(r.request().method()));
    await button('Spara projekt').click(); await response;
    await page.getByRole('alert').filter({hasText:'Projektet är sparat.'}).waitFor();
  };
  const chooseProject = async name => {
    await page.waitForFunction(()=>!document.querySelector('.toolbar .status')?.textContent.includes('Arbetar'));
    await button('Mina projekt').click();
    await page.locator('.project-list button').filter({hasText:name}).first().click();
    await page.waitForFunction(name=>document.querySelector('[role="dialog"]') || document.querySelector('input[aria-required=true]')?.value===name,name);
  };
  const names = async () => nav().getByRole('button').evaluateAll(nodes=>nodes.map(el=>el.childNodes[0].textContent));
  try {
    const health = await request('/health');
    assert.equal(health.application_version,'0.3.2');
    const initialCount=(await request('/projects')).length;
    const inputName='Indatakontroll 0.3.2 '+Date.now();
    const seed = await request('/template?example=true');
    seed.name = 'Sparat testprojekt 0.3.2 '+Date.now(); seed.responsible='Åsa Öberg';
    const saved = await request('/projects',seed);
    await page.goto(baseURL);
    await button('Mina projekt').click(); await button('+ Nytt projekt').click();
    await field('Projektnamn').waitFor();
    assert.equal(await page.locator('.toolbar .status').innerText(),'Nytt projekt');
    assert.ok((await page.locator('.save-file-status').innerText()).startsWith('Nytt projekt.'));
    // Both navigation surfaces use the same stable order, regardless of validation status.
    await button('Nästa: Nuläge →').click();
    const baseline = ['Volym','Rening','Pumpning','Källaröversvämningar','Bräddning','Övrigt'];
    assert.deepEqual(await names(),baseline);
    for (let i=0;i<baseline.length;i++) {
      assert.equal(await group(baseline[i]).getAttribute('aria-current'),'step');
      await button('Nästa: '+(baseline[i+1]||'Åtgärder')+' →').click();
    }
    const alternatives=['Om åtgärden','Byggnation','Effekter','Övrigt'];
    assert.deepEqual(await names(),alternatives);
    for(let i=0;i<alternatives.length;i++) {
      assert.equal(await group(alternatives[i]).getAttribute('aria-current'),'step');
      await button('Nästa: '+(alternatives[i+1]||'Granska')+' →').click();
    }
    await button('← Tillbaka').click();
    assert.equal(await group('Övrigt').getAttribute('aria-current'),'step');
    // Opening another project after looking at an untouched new project needs no save dialog.
    await chooseProject(seed.name);
    await page.waitForFunction(name=>document.querySelector('input[aria-required=true]')?.value===name,seed.name);
    assert.equal(await dialog().count(),0);
    assert.equal((await request('/projects')).length,initialCount+1);
    await field('Ansvarig person').fill('Ändring som ska kastas');
    await button('Mina projekt').click(); await button('+ Nytt projekt').click();
    await dialog().waitFor();
    assert.equal(await dialog().getByRole('button').count(),4);
    await button('Avbryt').click();
    assert.equal(await field('Ansvarig person').inputValue(),'Ändring som ska kastas');
    await button('+ Nytt projekt').click(); await button('Fortsätt utan att spara').click();
    await page.waitForFunction(()=>document.querySelector('input[aria-required=true]')?.value==='Nytt värderingsprojekt');
    assert.equal((await request('/projects/'+saved.id)).data.responsible,'Åsa Öberg');
    assert.equal(await page.evaluate(()=>localStorage.getItem('tsv-v031-recovery')),null);
    await field('Projektnamn').fill(inputName);
    await field('Ansvarig person').fill('Bengt Åström');
    await step('Nuläge').click(); await group('Volym').click();
    await field('Volym tillskottsvatten, mest troligt').fill('5000');
    await group('Källaröversvämningar').click();
    await button('Öppna stöd för Källaröversvämningsrisk').click();
    // Wait for parent validation, which used to incorrectly colour every helper input red.
    await page.waitForFunction(()=>document.querySelector('[data-field-path="baseline.floods"].invalid-field'));
    for(let i=1;i<=4;i++) {
      assert.equal(await isRed(field(`Återkomsttid, rad ${i}`)),i<=2);
      assert.equal(await isRed(field(`Antal översvämmade källare, rad ${i}`)),i<=2);
    }
    await field('Återkomsttid, rad 1').fill('3');
    await field('Antal översvämmade källare, rad 1').fill('0');
    await field('Återkomsttid, rad 2').fill('20');
    await field('Antal översvämmade källare, rad 2').fill('7');
    for(let i=1;i<=4;i++) assert.equal(await isRed(field(`Återkomsttid, rad ${i}`)),false);
    assert.equal(await isRed(field('Antal översvämmade källare, rad 1')),false,'Zero is a filled value');
    await page.screenshot({path:path.join(out,'oversvamningsstod.png'),fullPage:true});
    await button('Beräkna stödvärde').click(); await button('Använd i nuläget').click();
    await button('Stäng stöd för Källaröversvämningsrisk').click();
    const floods=field('Antal källaröversvämningar, mest troligt');
    assert.match(await floods.inputValue(),/^\d+(,\d)?$/);
    await floods.focus(); assert.match(await floods.inputValue(),/^\d+(,\d)?$/); await floods.blur();
    await saveLocal();
    const inputProject=(await request('/projects')).find(p=>p.name===inputName);
    const inputData=(await request('/projects/'+inputProject.id)).data;
    assert.equal(inputData.baseline.floods.mode,inputData.helpers.find(h=>h.kind==='flood').result.expected,'Display rounding must preserve helper precision');
    await floods.fill('1,234'); await floods.blur(); assert.equal(await floods.inputValue(),'1,2');
    await step('Åtgärder').click(); await group('Om åtgärden').click();
    assert.equal(await page.getByRole('group',{name:'Fördelning av borttaget tillskottsvatten'}).count(),0);
    await group('Byggnation').click();
    for(const kind of ['Klimatpåverkan anläggning','Trafikpåverkan']) {
      await button('Öppna stöd för '+kind).click();
      const length=field('Längd med schakt, mest troligt');
      await length.fill('');
      assert.equal(await isRed(length),true);
      await length.fill('100');
      await field('Längd schaktfritt, mest troligt').fill('0');
      assert.equal(await isRed(length),false);
      assert.equal(await isRed(field('Längd schaktfritt, mest troligt')),false);
      await page.screenshot({path:path.join(out,kind.startsWith('Klimat')?'klimatstod.png':'trafikstod.png'),fullPage:true});
      await button('Beräkna stödvärde').click(); await button('Använd i åtgärden').click();
      await button('Stäng stöd för '+kind).click();
    }
    await group('Effekter').click();
    const reduction=field('Minskning tillskottsvatten, mest troligt');
    await reduction.fill('123,456'); await reduction.blur(); assert.equal(await reduction.inputValue(),'123,5');
    await field('Grundvattenpåverkan').fill('60'); await field('Trög regnpåverkan').fill('25');
    assert.equal(await field('Snabb regnpåverkan').inputValue(),'15');
    const placement=await page.evaluate(()=>{
      const share=document.querySelector('.water-distribution');
      const water=document.querySelector('[data-field-path="alternatives.0.params.volume_reduction"]');
      const flood=document.querySelector('[data-field-path="alternatives.0.params.flood_reduction"]');
      return !!(water.compareDocumentPosition(share)&Node.DOCUMENT_POSITION_FOLLOWING) && !!(share.compareDocumentPosition(flood)&Node.DOCUMENT_POSITION_FOLLOWING);
    }); assert.ok(placement,'Distribution directly follows water reduction');
    await page.screenshot({path:path.join(out,'effekter.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.screenshot({path:path.join(out,'effekter-mobil.png'),fullPage:true});
    await page.setViewportSize({width:1440,height:1100});
    await saveLocal();
    await chooseProject(seed.name); await button('Fortsätt utan att spara').click();
    await chooseProject(inputName);
    assert.equal(await field('Ansvarig person').inputValue(),'Bengt Åström');
    await step('Åtgärder').click(); await group('Effekter').click();
    assert.equal(await field('Grundvattenpåverkan').inputValue(),'60');
    assert.equal(await reduction.inputValue(),'123,5');
    // Produce a report and portable analysis from a complete test project.
    await chooseProject(seed.name);
    await step('Granska').click(); await button('Beräkna och visa resultat →').click();
    await page.getByRole('link',{name:'Exportera PDF-rapport',exact:true}).waitFor();
    const pdfURL=await page.getByRole('link',{name:'Exportera PDF-rapport',exact:true}).getAttribute('href');
    fs.writeFileSync(path.join(out,'rapport.pdf'),await (await page.request.get(baseURL+pdfURL)).body());
    const download=page.waitForEvent('download');
    await page.evaluate(()=>{window.showSaveFilePicker=undefined;});
    await button('Spara analys som fil').click();
    await (await download).saveAs(path.join(out,'analys.tsvanalys'));
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'verification.json'),JSON.stringify({result:'passed',version:health.application_version,browserErrors:errors,checks:8},null,2));
    console.log('PASS 0.3.2: stable navigation, two flood rows, live highlighting, decimals, distribution, responsible, save/discard/pristine guard, persisted state, PDF and analysis file.');
  } catch(error) {
    await page.screenshot({path:path.join(out,'failure.png'),fullPage:true});
    throw error;
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exit(1);});
