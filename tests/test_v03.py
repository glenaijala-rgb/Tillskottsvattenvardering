import copy
from datetime import datetime
from io import BytesIO
from zoneinfo import ZoneInfo
import json
import numpy as np
import openpyxl
import pytest
from fastapi.testclient import TestClient
from backend.app import create_app
from backend.catalog import blank_project, example_project, parameter
from backend.carbon import carbon_value
from backend.engine import calculate, validate, sample, InputError
from backend.helpers import calculate_helper
from backend.arv import default_arv


def test_next_year_defaults_arv_and_optional_items():
    p = blank_project()
    assert p['analysis']['start'] == datetime.now(ZoneInfo('Europe/Stockholm')).year + 1
    assert p['analysis']['end'] == p['analysis']['start'] + 100
    assert p['analysis']['rate'] == 3.5
    assert p['analysis']['carbon_asek'] is True
    assert p['baseline']['other']['excluded'] is True
    assert all(a['params'][k]['excluded'] for a in p['alternatives'] for k in ('renewal','other_cost','other_benefit'))
    for key in ('arv_ground','arv_slow','arv_fast'):
        value=p['baseline'][key]
        assert 0 < value['low'] < value['mode'] < value['high']
        assert value['derived']['kind'] == 'arv'
    # Neither a different project nor the existing fixture is mutated by defaults.
    assert not any(v.get('derived') for v in example_project()['baseline'].values())


@pytest.mark.parametrize('times,counts,expected',[
    ([1,10,None,None],[0,10,None,None],5.5),
    ([None,10,1,None],[None,10,0,None],5.5),
    ([1,2,5,10],[0,0,0,10],1.5),
    ([1,10,None,None],[0,0,None,None],0),
])
def test_partial_flood_rows(times,counts,expected):
    assert calculate_helper('flood',dict(times=times,counts=counts),{})['expected']==pytest.approx(expected)


@pytest.mark.parametrize('times,counts',[
    ([1,None,None,None],[0,None,None,None]),
    ([1,10,None,None],[0,None,None,None]),
    ([1,1,None,None],[0,10,None,None]),
    ([1,10,None,None],[10,0,None,None]),
    ([0,10,None,None],[0,10,None,None]),
])
def test_invalid_flood_rows(times,counts):
    with pytest.raises(InputError):
        calculate_helper('flood',dict(times=times,counts=counts),{})


def test_arv_percentiles_propagate_as_gamma_not_bounded_pert():
    settings=dict(start=2027,end=2127,rate=3.5)
    h=calculate_helper('arv',default_arv(settings),settings)
    value=h['apply']['arv_ground']
    draws=sample(value,np.random.default_rng(42),50000)
    assert np.mean(draws < value['low']) == pytest.approx(.05,abs=.004)
    assert np.mean(draws > value['high']) == pytest.approx(.05,abs=.004)
    assert np.quantile(draws,.5)==pytest.approx(value['mode'],rel=.006)
    p=example_project()
    p['analysis'].update(settings)
    p['alternatives'][0].update(start=2027,end=2028)
    for key,value in h['apply'].items():
        p['baseline'][key]=dict(value,source='Beräkningshjälp: Investering reningsverk',note='')
    result=calculate(p)['alternatives'][0]['annual_benefits']['arv']
    assert result['p05'] < result['p50'] < result['p95']
    p['analysis']['rate']=4
    with pytest.raises(InputError,match='Uppdatera reningsverkets'):
        validate(p)


def test_asek_year_specific_operating_and_building_costs():
    p=example_project()
    p['analysis'].update(start=2027,end=2030,rate=0,carbon_asek=True,carbon=None)
    for item in p['baseline'].values(): item['mode']=0
    p['baseline']['volume']['mode']=100
    p['baseline']['treatment_co2']['mode']=1
    a=p['alternatives'][0]
    a.update(start=2027,end=2028)
    for item in a['params'].values(): item['mode']=0
    a['params']['volume_reduction']['mode']=10
    a['params']['construction_co2']['mode']=100
    r=calculate(p)['alternatives'][0]
    # Source table cells K38:N38; independent arithmetic, no call to carbon_value.
    assert r['costs']['p50']==pytest.approx(50*(2.50504+2.64567))
    assert r['benefits']['p50']==pytest.approx(10*(2.78630+2.92693))
    assert r['npv']['p50']==pytest.approx(r['benefits']['p50']-r['costs']['p50'])
    assert r['pv_cost_categories']['construction_co2']['p50']==r['costs']['p50']
    assert r['annual'][0]['cost']['p50']==pytest.approx(50*2.50504)
    assert carbon_value(p['analysis'],2127)==5.22
    p['analysis'].update(carbon_asek=False,carbon=7)
    manual=calculate(p)['alternatives'][0]
    assert manual['costs']['p50']==700
    assert manual['benefits']['p50']==140


def test_exports_are_snapshot_bound_and_complete(tmp_path):
    client=TestClient(create_app(tmp_path/'projects.sqlite3'))
    p=example_project()
    p['name']='=1+1 <Test> åäö'
    p['notes']='En rapport med åäö och <vinkelparenteser>.'
    p['alternatives'][0]['name']='Nuläge'
    p['alternatives'][1]['name']='Nuläge'
    saved=client.post('/api/projects',json=p).json()
    run=client.post(f"/api/projects/{saved['id']}/calculate",json={'revision':saved['revision']}).json()
    before=copy.deepcopy(run)
    x=client.get(f"/api/runs/{run['id']}/export/xlsx")
    assert x.status_code==200
    wb=openpyxl.load_workbook(BytesIO(x.content))
    assert len(wb.sheetnames)==11
    assert wb['Projekt']['C7'].value==p['name']
    assert wb['Projekt']['C7'].data_type=='s'
    assert not any(c.data_type == 'f' for ws in wb for row in ws for c in row)
    assert wb['Nuläge'].max_row == 6 + len(p['baseline'])
    assert wb['Parametrar åtgärder'].max_row == 6 + sum(len(a['params']) for a in p['alternatives'])
    assert wb['Sammanfattning']['D7'].value==pytest.approx(run['result']['alternatives'][0]['npv']['p50'])
    assert wb['Koldioxidvärdering'].max_row==17
    paths={row[0].value:row[3].value for row in wb['Alla sparade data'].iter_rows(min_row=7,min_col=2,max_col=5)}
    assert paths['/input/name']==p['name']
    assert '/input/alternatives/2/params/investment/mode' in paths
    assert '/result/alternatives/0/annual/0/discounted_net/p95' in paths
    pdf=client.get(f"/api/runs/{run['id']}/export/pdf")
    assert pdf.status_code==200
    assert pdf.content.startswith(b'%PDF-') and b'%%EOF' in pdf.content[-50:]
    # A later edit must not change the report of this earlier run.
    p['name']='Senare projektversion'
    client.put(f"/api/projects/{saved['id']}",json={'data':p,'revision':saved['revision']})
    again=client.get(f"/api/runs/{run['id']}").json()
    assert again==before
    assert client.get(f"/api/runs/{run['id']}/export/csv").status_code==400
