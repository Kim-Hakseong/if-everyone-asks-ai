// 한국 중심 메르카토르 좌표(km). dev/geo.py와 같은 식입니다.
const R = 6371.0088, LAT0 = 36.3, LON0 = 127.5, rad = Math.PI / 180;
const K = Math.cos(LAT0 * rad), merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * rad) / 2)), M0 = merc(LAT0);
export const world = (lon, lat) => [R * K * (lon - LON0) * rad, R * K * (merc(lat) - M0)];
export const lonlat = (x, y) => [LON0 + x / (R * K) / rad, (2 * Math.atan(Math.exp(y / (R * K) + M0)) - Math.PI / 2) / rad];
export const ORIGIN = [-280, -360], SIZE = 700, TILE = 4, EARTH = R;
/** 메르카토르에서 1 km가 실제로 몇 km인지 */
export const trueScale = (y) => Math.cos(lonlat(0, y)[1] * rad) / K;
