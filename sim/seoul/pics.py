# pictures for VALIDATION.md. run: .venv/bin/python -I seoul/pics.py
import json,numpy as np,matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, matplotlib.font_manager as fm, glob
from scipy.stats import norm
f=[p for p in fm.findSystemFonts() if p.endswith('NanumGothic.ttf') or p.endswith('NanumSquareR.ttf')]
if f: fm.fontManager.addfont(f[0]); plt.rcParams['font.family']=fm.FontProperties(fname=f[0]).get_name()
B,O,INK,MUT='#257de0','#f47230','#191919','#666666'
plt.rcParams.update({'axes.edgecolor':'#cccccc','axes.labelcolor':MUT,'xtick.color':MUT,'ytick.color':MUT,'text.color':INK,'axes.spines.top':False,'axes.spines.right':False,'axes.unicode_minus':False,'font.size':10})
v=json.load(open('seoul/x/validate.json'))['rows']
# 1 predicted against real, held-out districts
ks=['한식음식점','커피-음료','미용실','치과의원']; fig,ax=plt.subplots(1,4,figsize=(14,3.9))
for a,k in zip(ax,ks):
    r=[x for x in v if x['key']==k and x['t']=='won'][0]; o=np.array([x or np.nan for x in r['obs']],float)/1e8/3; p=np.array([x or np.nan for x in r['pred']],float)/1e8/3; m=~np.isnan(o)&~np.isnan(p)
    lo,hi=np.nanpercentile(o,1)*.6,np.nanmax(o)*1.6; a.plot([lo,hi],[lo,hi],color='#bbbbbb',lw=1,zorder=1); a.scatter(o[m],p[m],s=14,color=B,alpha=.55,lw=0,zorder=2); a.set(xscale='log',yscale='log',xlim=(lo,hi),ylim=(lo,hi)); a.xaxis.set_major_formatter(plt.FuncFormatter(lambda t,_:f'{t:g}')); a.yaxis.set_major_formatter(plt.FuncFormatter(lambda t,_:f'{t:g}')); a.set_title(f"{k}  오차 {r['model']['wape']*100:.0f} %",loc='left',fontsize=11); a.set_xlabel('실제 매출 추정(억 원/월)')
ax[0].set_ylabel('모형(억 원/월)'); fig.suptitle('행정동마다 점 하나. 선 위에 있으면 맞은 것. 점마다 그 자치구를 빼고 맞춘 값',x=.01,ha='left',fontsize=12); fig.tight_layout(); fig.savefig('pics/1-sales.png',dpi=120); plt.close(fig)
# 2 error per trade
w=sorted([x for x in v if x['t']=='won'],key=lambda x:x['model']['wape']-x['equal']['wape']); fig,a=plt.subplots(figsize=(9,10)); y=np.arange(len(w))[::-1]
for i,x in zip(y,w): a.plot([x['model']['wape'],x['equal']['wape']],[i,i],color='#cccccc',lw=2,zorder=1)
a.scatter([x['equal']['wape'] for x in w],y,s=48,color=O,label='모든 가게가 똑같이 번다고 볼 때',zorder=2,ec='white',lw=1.5); a.scatter([x['model']['wape'] for x in w],y,s=48,color=B,label='우리 모형',zorder=3,ec='white',lw=1.5)
a.set_yticks(y,[x['key'] for x in w]); a.set_xlim(0,1.5); a.xaxis.grid(True,color='#eeeeee'); a.set_axisbelow(True); a.set_xlabel('매출 오차(틀린 금액의 합 ÷ 전체 매출). 왼쪽일수록 좋음'); a.legend(loc='lower right',frameon=False); a.set_title('위쪽 업종은 모형이 낫고, 아래쪽 업종은 똑같이 나누는 편이 낫다',loc='left'); fig.tight_layout(); fig.savefig('pics/2-trades.png',dpi=120); plt.close(fig)
# 3 closings against change of sales per shop, with what the model expects
s=json.load(open('seoul/x/survival.json'))['change']; mid=[.42,.55,.65,.75,.85,.95,1.05,1.17,1.36,1.8]; obs=[r[5] for r in s]; se=[r[6] for r in s]
c=.13/.75; x=np.linspace(.4,1.8,80); z=norm.ppf(.25); pr=lambda cause:(1-cause)+cause*norm.cdf((1-x-c)*-z/c)/.25
fig,a=plt.subplots(figsize=(9,4.8)); a.fill_between(x*100-100,pr(.05),pr(.7),color=O,alpha=.18,lw=0); a.plot(x*100-100,pr(.5),color=O,lw=2,label='모형이 기대하는 폐업(띠는 가정의 범위)'); a.errorbar(np.array(mid)*100-100,obs,yerr=2*np.array(se),fmt='o',color=B,ms=8,lw=1.5,label='서울 실제 폐업 2024~2025'); a.axhline(1,color='#bbbbbb',lw=1); a.set(xlabel='가게당 매출 변화(%, 같은 업종 서울 평균에 견줌)',ylabel='폐업(업종 평균 = 1)',ylim=(0,3)); a.legend(frameon=False); a.set_title('매출이 줄어든 동네에서 폐업이 더 늘지는 않았다: 모형의 폐업 숫자는 확인되지 않음',loc='left'); fig.tight_layout(); fig.savefig('pics/3-closings.png',dpi=120); plt.close(fig)
print([ (round(m*100-100),round(o,2),round(float(np.interp(m,x,pr(.5))),2)) for m,o in zip(mid,obs)])
