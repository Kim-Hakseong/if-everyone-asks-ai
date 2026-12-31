"""GenRank API client: cache first, never asks twice, keeps a daily reserve. The key is read from ~/.genrank_key and never printed."""
import os,json,time,sys,datetime,urllib.parse,requests
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); C=os.path.join(os.path.dirname(D),'cache')
B='https://www.genrank.com/api/v2'; LEDGER=os.path.join(C,'quota.jsonl')
RESERVE=int(os.environ.get('GR_RESERVE','150'))
_s=None
class Stop(Exception): pass
def _sess():
    global _s
    if _s is None:
        _s=requests.Session(); _s.headers['Authorization']='Bearer '+open(os.path.expanduser('~/.genrank_key')).read().strip()
    return _s
def _state():
    try: return json.loads(open(LEDGER).read().strip().split('\n')[-1])
    except Exception: return None
def today(): return datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
def get(path,params,cache,cost=1,reserve=None):
    f=os.path.join(C,cache)
    if os.path.exists(f): return json.load(open(f))
    rv=RESERVE if reserve is None else reserve
    if today().weekday()==6 and reserve is None: rv=min(rv,40)
    st=_state()
    if st and st['day']==today().strftime('%F') and st['left'] is not None and st['left']-cost<rv: raise Stop(f"day quota: {st['left']} left, reserve {rv}")
    os.makedirs(C,exist_ok=True)  # a fresh clone has no cache/ yet
    for a in range(5):
        r=_sess().get(B+path,params=params,timeout=60)
        h=r.headers; q=h.get('X-Quota-Remaining'); m=h.get('X-Quota-Month-Remaining')
        with open(LEDGER,'a') as g: g.write(json.dumps(dict(day=today().strftime('%F'),t=today().strftime('%T'),path=path,cost=cost,status=r.status_code,limit=h.get('X-Quota-Limit'),left=int(q) if q else None,month=int(m) if m else None,rpm=h.get('X-RateLimit-Limit'),rl=h.get('X-RateLimit-Remaining')))+'\n')
        if r.status_code==200:
            os.makedirs(os.path.dirname(f),exist_ok=True); open(f+'.tmp','w').write(r.text); os.replace(f+'.tmp',f)
            if h.get('X-RateLimit-Remaining') is not None and int(h['X-RateLimit-Remaining'])<=2: time.sleep(max(1,int(h.get('X-RateLimit-Reset',time.time()+20))-time.time()+1))
            return r.json()
        if r.status_code in(429,503):
            if 'QUOTA' in r.text: raise Stop(r.text[:300])
            time.sleep(min(120,int(h.get('Retry-After','30'))+1)); continue
        return dict(error=r.status_code,body=r.text[:300])
    raise Stop('5 failures on '+path)
