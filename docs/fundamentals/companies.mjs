import {validateCompany,FIELDS} from './engine.mjs';
// Numeric facts transcribed from the consolidated annual statements (USD millions).
// Missing comparative balance-sheet values remain null. No market-price data.
const make=(symbol,name,standard,source,url,values,note)=>({...validateCompany({symbol,name,currency:'USD',standard,source,rows:values.map(([end,...numbers])=>({end,...Object.fromEntries(FIELDS.map((k,i)=>[k,numbers[i]??null]))}))}),origin:'filing',url,note});
export const companies=[
 make('NASDAQ:AAPL','Apple Inc.','US GAAP','SEC EDGAR · Form 10-K FY2026','https://www.sec.gov/Archives/edgar/data/320193/000032019326000026/aapl-20260926.htm',[
 ['2024-09-28',391035,180683,123216,93736,93736,118254,9447],
 ['2025-09-27',416161,195201,133050,112010,112010,111482,12715,359241,285508,73733,73733,147957,165631],
 ['2026-09-26',478834,233602,158063,132175,132175,145097,9041,404548,292455,112093,112093,173857,169915]
 ],'Capex: pagamentos pela aquisição de imobilizado.'),
 make('NASDAQ:MSFT','Microsoft Corporation','US GAAP','Microsoft · Annual Report FY2026','https://www.microsoft.com/investor/reports/ar26/index.html',[
 ['2024-06-30',245122,171008,109433,88136,88136,118548,44477],
 ['2025-06-30',281724,193893,128528,101832,101832,136162,64551,619003,275524,343479,343479,191131,141218],
 ['2026-06-30',331839,225465,155237,133749,133749,182935,115948,758376,315989,442387,442387,207710,168825]
 ],'Capex: adições a imobilizado na demonstração de fluxo de caixa.'),
 make('NYSE:PBR','Petrobras','IFRS','SEC EDGAR · Form 6-K · demonstrações FY2025 em USD','https://www.sec.gov/Archives/edgar/data/1119639/000129281426000706/pbrfs4q25usd_6k.htm',[
 ['2023-12-31',102409,53974,38033,24995,24884,43212,12114],
 ['2024-12-31',91416,45972,26876,7605,7528,37984,14644,181645,122295,59350,59106,21836,31460],
 ['2025-12-31',89195,42459,26113,19720,19634,36047,19521,222337,146446,75891,75565,25448,36051]
 ],'Petrobras é uma companhia brasileira; dados consolidados apresentados em USD no Form 6-K, não cotações do ADR. Capex inclui imobilizado e intangíveis; lucro operacional antes do resultado financeiro, equivalência patrimonial e impostos.')
];
