/** Reference snapshot transcribed from WDI country pages on 2026-12-01.
 * Rounded exactly as shown on those pages; not API precision or a live quote.
 * GDP trillions converted to USD, all other values retain displayed units.
 * Sources: https://data.worldbank.org/country/{slug}, CC BY 4.0.
 */
const sourceRows=[
 ['BRA','brazil',2.28,10713.3,2.3,6.0,5.0,2025],
 ['USA','united-states',30.77,90026.5,2.2,4.2,2.9,2024],
 ['CHN','china',19.5,13862.0,5.0,4.6,0.1,2025],
 ['DEU','germany',5.05,60496.4,0.2,3.7,2.2,2025],
 ['JPN','japan',4.44,35951.0,1.2,2.5,3.2,2025],
 ['IND','india',3.96,2702.5,7.6,4.2,2.4,2025],
 ['GBR','united-kingdom',4.0,57602.0,1.4,4.7,3.9,2025],
 ['MEX','mexico',1.83,13889.2,0.6,2.7,3.8,2025]
];
export const SNAPSHOT_DATE='2026-12-01';
export const COUNTRY_SOURCES=Object.fromEntries(sourceRows.map(([id,slug])=>[id,'https://data.worldbank.org/country/'+slug]));
const codes=['NY.GDP.MKTP.CD','NY.GDP.PCAP.CD','NY.GDP.MKTP.KD.ZG','SL.UEM.TOTL.ZS','FP.CPI.TOTL.ZG'];
export function snapshot(code){const idx=codes.indexOf(code);return {code,startYear:2024,endYear:2025,updated:null,records:idx<0?[]:sourceRows.map(row=>({country:row[0],year:idx===4?row[7]:2025,value:idx===0?Math.round(row[2]*1e12):row[2+idx],obsStatus:''}))};}
