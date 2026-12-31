"""Prints the newest finished week of GenRank's Korean regional index (YYYY-MM-DD, Sunday; empty if none).
The three lists the pipeline reads (regions, categories, models) are fetched into cache/meta/ first if they are not there yet. Each answer is asked once."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import gr
def get(path,params,cache):
    x=gr.get(path,dict(language='ko',**params),cache)
    if 'error' in x: sys.exit(f'{path}: {x}')
    return x
get('/regions',{},'meta/regions.json')
get('/categories',{},'meta/categories.json')
get('/models',dict(scope='regional'),'meta/models_regional.json')
runs=get('/runs',dict(scope='regional',weeks=2),f'runs/{gr.today():%F}.json').get('runs',[])
print(max((r['week_start'] for r in runs if r['status']=='completed'),default=''))
