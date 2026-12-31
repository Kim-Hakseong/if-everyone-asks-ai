# tax office notice 2026-14 (expense rates for income of 2025) -> code, class, name, standard rate, simple rate
import re,sys,glob,csv,xml.etree.ElementTree as ET
rows=[]
for f in sorted(glob.glob(sys.argv[1]+'/Contents/section*.xml')):
    for tr in ET.parse(f).iter():
        if tr.tag.endswith('}tr'):
            c=[]
            for tc in tr:
                if tc.tag.endswith('}tc'): c.append(' '.join(''.join(t.text or '' for t in p.iter() if t.tag.endswith('}t')) for p in tc.iter() if p.tag.endswith('}p')).strip())
            rows.append(c)
print(len(rows)); 
for r in rows[:12]: print(r)
csv.writer(open(sys.argv[2],'w')).writerows(rows)
