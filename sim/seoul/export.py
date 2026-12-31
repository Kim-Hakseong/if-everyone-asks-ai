# Seoul as one 'district' for the JavaScript engine. run: .venv/bin/python seoul/export.py
import sys,json; sys.path.insert(0,'seoul')
from cv import *
ks=list(M); m={n:i for i,k in enumerate(ks) for n in M[k]}; tr=sh['상권업종소분류명'].map(m).fillna(255).astype(int).values
sel=np.arange(len(sh)); g=(cd>=0); pop=np.where(cd>=0,(D.res.values/cnt)[cd],0)[g]; wk=np.where(cd>=0,(D.work.values/cnt)[cd],0)[g]; od=(np.where(cd>=0,(D.old.values)[cd],0)[g])*pop
sales={k:{t:[None if np.isnan(v) else round(float(v)) for v in S[S.k==k].set_index('c').reindex(D.index)[t].values] for t in ('n','won')} for k in ks}
sw=S[S.k==ks[0]]
json.dump(dict(keys=ks,x=[round(v) for v in sh.x-180000],y=[round(v) for v in sh.y-435000],trade=tr.tolist(),dong=sh.di.tolist(),cx=(gx.ravel()[g]-180000).round().tolist(),cy=(gy.ravel()[g]-435000).round().tolist(),res=pop.round(1).tolist(),work=wk.round(1).tolist(),old=od.round(1).tolist(),gu=gu.tolist(),fold=fd.tolist(),names=D.n.tolist(),sales=sales),open('seoul/x/seoul.json','w'),ensure_ascii=False)
a=json.load(open('seoul/x/seoul.json')); a['area']=sh.ai.tolist(); a['afold']=[fold.get(g,0) for g in A.gu]; a['akind']=A.kind.tolist()
a['asales']={k:{t:[None if np.isnan(v) else round(float(v)) for v in SA[SA.k==k].set_index('c').reindex(A.c)[t].values] for t in ('n','won')} for k in ks}
json.dump(a,open('seoul/x/seoul.json','w'),ensure_ascii=False)
