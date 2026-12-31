# 공통 좌표: 한국 중심 메르카토르(km). x 동쪽, y 북쪽. 위도 36.3도에서 실제 거리와 같다.
import numpy as np
R=6371.0088; LAT0=36.3; LON0=127.5; K=np.cos(np.radians(LAT0))
M0=np.log(np.tan(np.pi/4+np.radians(LAT0)/2))
def world(lon,lat):
    lon=np.asarray(lon,float); lat=np.asarray(lat,float)
    return R*K*np.radians(lon-LON0), R*K*(np.log(np.tan(np.pi/4+np.radians(lat)/2))-M0)
# 업종 큰 묶음 -> 빛 색 번호. 0 음식 1 카페·술 2 소매 3 의료 4 학원 5 미용·생활 6 부동산·사무 7 놀이·숙박
def group(code,name):
    c=code[:2]
    if c=='I2': return 1 if ('카페' in name or '커피' in name or '주점' in name or '맥주' in name or '빵' in name or '아이스크림' in name) else 0
    return {'G2':2,'Q1':3,'P1':4,'S2':5,'L1':6,'M1':6,'N1':6,'R1':7,'I1':7}.get(c,2)
