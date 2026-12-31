import pickle,numpy as np,pandas as pd,sys,json
from scipy.signal import fftconvolve
from scipy.optimize import minimize
from scipy.spatial import cKDTree
sys.path.insert(0,'seoul'); from fit import M
sh,D,A,G,S,SA=pickle.load(open('seoul/x/joined.pkl','rb'))
H=200; x0,y0=G[:,0].min()-400,G[:,1].min()-400; NX=int((G[:,0].max()-x0)//H+3); NY=int((G[:,1].max()-y0)//H+3)
# demand lattice at 200 m: spread each dong evenly over its lattice points
import shapefile,glob,shapely.geometry as sg,shapely
P=[sg.shape(s.__geo_interface__).buffer(0) for s in shapefile.Reader(glob.glob('seoul/x/dong/*.shp')[0],encoding='utf-8').shapes()]
gx,gy=np.meshgrid(x0+H*np.arange(NX),y0+H*np.arange(NY),indexing='ij'); q=shapely.STRtree(P).query(shapely.points(gx.ravel(),gy.ravel()),predicate='within')
cd=np.full(NX*NY,-1); cd[q[0]]=q[1]
for i in range(len(P)):
    if not (cd==i).any(): cd[int((P[i].centroid.x-x0)/H+.5)*NY+int((P[i].centroid.y-y0)/H+.5)]=i
cnt=np.bincount(cd[cd>=0],minlength=len(D)); 
fld=lambda v: np.where(cd>=0,(v/cnt)[cd],0.).reshape(NX,NY)
R,W,F=fld(D.res.values),fld(D.work.values),fld(D.flo.values)
# floating people sit where shops are: spread inside the dong by all shops (half) and evenly (half) is NOT done; kept even
kx=(np.arange(2*NX-1)-NX+1)*H; ky=(np.arange(2*NY-1)-NY+1)*H; dist=np.hypot(*np.meshgrid(kx,ky,indexing='ij'))
gu=(D.index.values//1000); gus=np.unique(gu); rng=np.random.default_rng(1); fold={g:i%5 for i,g in enumerate(rng.permutation(gus))}; fd=np.array([fold[g] for g in gu])
def shops(k):
    m=sh['상권업종소분류명'].isin(M[k]).values; s=sh[m]; return s
def field(s):
    a=((s.x.values-x0)/H+.5).astype(int); b=((s.y.values-y0)/H+.5).astype(int); return a,b
al,bl=field(sh); ALL=np.bincount(al*NY+bl,minlength=NX*NY).reshape(NX,NY).astype(float)
def model(p,a,b,kind='pow',agg=0.):
    lam,ww,wf=p[:3]; r=150.
    f=(dist**2+r*r)**(-lam/2)*r**lam
    n=np.bincount(a*NY+b,minlength=NX*NY).reshape(NX,NY).astype(float)
    dem=R+ww*W+wf*F
    s=n*(1+ALL)**p[3] if len(p)>3 else n
    den=np.maximum(fftconvolve(s,f,mode='same') if False else conv(s,f),1e-9)
    v=conv(dem/den,f)
    att=(1+ALL[a,b])**p[3] if len(p)>3 else 1.
    return v[a,b]*att
from numpy.fft import rfft2,irfft2
sx,sy=3*NX,3*NY
_c={}
def conv(s,f):
    key=id(f)
    Fh=rfft2(f,(sx,sy)); o=irfft2(rfft2(s,(sx,sy))*Fh,(sx,sy)); return o[NX-1:2*NX-1,NY-1:2*NY-1]
def nearest(s):
    t=cKDTree(s[['x','y']].values); m=cd>=0; _,j=t.query(np.c_[gx.ravel()[m],gy.ravel()[m]]); return np.bincount(j,weights=(R+W*.0+0*F).ravel()[m],minlength=len(s))
if __name__=='__main__':
    out=[]; tr=sys.argv[1].split(',') if len(sys.argv)>1 else list(M)
    for k in tr:
        s=shops(k); a,b=field(s); y=S[S.k==k].set_index('c').reindex(D.index)[['n','won']]
        for tgt in ['n','won']:
            o=y[tgt].values; ok=~np.isnan(o); di=s.di.values
            pr=lambda v: np.bincount(di,weights=v,minlength=len(D))
            def cv(vf,p0=None,bd=None):
                P=np.zeros(len(D)); ps=[]
                for f in range(5):
                    trn=ok&(fd!=f)
                    if p0 is None: v=vf
                    else:
                        def loss(p):
                            v=pr(vf(p)); c=o[trn].sum()/v[trn].sum(); return ((np.sqrt(c*v[trn])-np.sqrt(o[trn]))**2).sum()/o[trn].sum()
                        r=minimize(loss,p0,bounds=bd,method='L-BFGS-B',options=dict(maxiter=25,eps=0.02)); ps.append(r.x); v=pr(vf(r.x))
                    P[fd==f]=(v*o[trn].sum()/v[trn].sum())[fd==f]
                return P,np.array(ps)
            def met(P):
                e=P[ok]-o[ok]; return dict(wape=np.abs(e).sum()/o[ok].sum(), med=np.median(np.abs(e)/o[ok]), r=np.corrcoef(P[ok],o[ok])[0,1], rl=np.corrcoef(np.log(P[ok]+1),np.log(o[ok]))[0,1], bias=e.sum()/o[ok].sum())
            eq,_=cv(pr(np.ones(len(s)))); ne,_=cv(pr(nearest(s)))
            g0,_=cv(pr(model([1.5,1.,0.],a,b)))
            g3,p3=cv(lambda p:model(p,a,b),[1.5,.5,.3],[(0.3,4),(0,5),(0,5)])
            g4,p4=cv(lambda p:model(p,a,b),[1.5,.5,.3,.2],[(0.3,4),(0,5),(0,5),(-.5,1.5)])
            res=dict(k=k,t=tgt,n=int(ok.sum()),shops=len(s),eq=met(eq),near=met(ne),g0=met(g0),g3=met(g3),g4=met(g4),p3=p3.mean(0).round(2).tolist(),p4=p4.mean(0).round(2).tolist()); out.append(res)
            print(k,tgt,len(s),' | '.join(f"{m}: W {res[m]['wape']:.2f} med {res[m]['med']:.2f} r {res[m]['r']:.2f} rl {res[m]['rl']:.2f}" for m in ['eq','near','g0','g3','g4']),res['p3'],res['p4'],flush=True)
    json.dump(out,open('seoul/x/cv_%s.json'%sys.argv[2],'w'))
