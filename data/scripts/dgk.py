"""data.go.kr file downloads without login. usage: dgk.py <publicDataPk> [index]  -> raw/<pk>/"""
import sys,re,os,requests
S=requests.Session(); S.headers['User-Agent']='Mozilla/5.0 (X11; Linux x86_64) research'; B='https://www.data.go.kr'
R=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'raw')
def get(k,i=0):
    h=S.get(f'{B}/data/{k}/fileData.do',timeout=60).text
    t=re.search(r'<title>([^<]*)',h); ms=re.findall(r"fn_fileDataDown\('(\d+)', '([^']+)', '([^']*)','([^']*)'",h)
    lic=re.findall(r'이용허락범위[\s\S]{0,300}',h)[:1]
    print(k,t and t[1].strip(),'| files',len(ms),'|',re.sub(r'<[^>]+>|\s+',' ',lic[0])[:120] if lic else '')
    if not ms: return
    m=ms[i]; j=S.get(B+'/tcs/dss/selectFileDataDownload.do',params=dict(publicDataDetailPk=m[1],publicDataPk=m[0],atchFileId=m[2],fileDetailSn=m[3],publicDataTyCode='PR0051'),timeout=60).json()
    os.makedirs(f'{R}/{k}',exist_ok=True)
    with S.get(B+'/cmm/cmm/fileDownload.do',params=dict(atchFileId=j['atchFileId'],fileDetailSn=j['fileDetailSn'],dataNm='x'),timeout=600,stream=True) as r:
        cd=r.headers.get('Content-Disposition','').encode('latin1','ignore').decode('utf8','ignore'); e=re.search(r'\.(\w+)"?;?$',cd); fn=f'{R}/{k}/f{i}.{e[1] if e else "bin"}'
        with open(fn,'wb') as f:
            for c in r.iter_content(1<<20): f.write(c)
    print(fn,os.path.getsize(fn),cd[:200])
if __name__=='__main__': get(sys.argv[1],int(sys.argv[2]) if len(sys.argv)>2 else 0)
