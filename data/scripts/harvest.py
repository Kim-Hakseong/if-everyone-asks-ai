"""Reads one consistent week of the Korean regional index: every (trade, sigungu) pair of /regions, best trades first.
usage: harvest.py <week YYYY-MM-DD (Sunday)> [max questions this run]   Safe to repeat: cached answers are skipped, stops at the daily reserve."""
import sys,json,os,glob
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import gr
W=sys.argv[1]; MAX=int(sys.argv[2]) if len(sys.argv)>2 else 10**6
P=['services-health-ophthalmology','services-health-mental','services-pets-vets','services-health-dental','services-health-dermatology','services-health-orthopedics','services-health-oriental','places-cafes','services-health-ent','services-health-pediatrics','places-dining','services-beauty-hair','services-beauty-nails','services-fitness-gyms','services-fitness-yoga','services-realestate-agents','places-study-cafes','services-education-math','services-education-english','services-auto-repair','places-dining-korean','services-health-obgyn','services-events-florists','services-beauty-skincare','services-health-plastic-surgery','services-health-urology','places-dining-chinese','places-dining-japanese','places-dining-western','services-fitness-pt','services-beauty-barber','services-pets-grooming','services-auto-wash','services-auto-tires','services-education-art','services-home-laundry','services-fitness-golf','services-events-photography','services-beauty-waxing','services-beauty-spa','services-home-remodeling','services-professional-accounting','services-legal','services-legal-scriveners']
def regions():
    d=json.load(open(os.path.join(gr.C,'meta/regions.json'))); return [r for r in d['regions'] if r['level']=='sigungu']
def pairs():
    R=regions(); first=['seoul-gangnam','seoul-nowon','gangneung']; out=[(s,l['key']) for s in first for r in R if r['slug']==s for l in r['leaves']]
    keys=P+sorted({l['key'] for r in R for l in r['leaves']}-set(P),key=lambda k:-sum(l['key']==k for r in R for l in r['leaves']))
    for k in keys:
        for r in sorted(R,key=lambda r:-len(r['leaves'])):
            if r['slug'] not in first and any(l['key']==k for l in r['leaves']): out.append((r['slug'],k))
    return out
if __name__=='__main__':
    n=0; ps=pairs(); err=0
    todo=[p for p in ps if not os.path.exists(f'{gr.C}/w{W}/{p[0]}/{p[1]}.json')]
    print('pairs',len(ps),'cached',len(ps)-len(todo))
    try:
        for s,k in todo:
            if n>=MAX: break
            x=gr.get(f'/questions/{k}--{s}/results',dict(language='ko',week=W),f'w{W}/{s}/{k}.json'); n+=1
            if 'error' in x: err+=1; print('ERR',s,k,x)
            elif x['week_start']!=W: print('WEEK DIFFERS',s,k,x['week_start']); os.remove(f'{gr.C}/w{W}/{s}/{k}.json'); break
    except gr.Stop as e: print('STOP',e)
    print('read',n,'errors',err,'left to do',len(todo)-n)
