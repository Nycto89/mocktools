// Run from the checkout with Node. No network calls or dependencies.
const {readFileSync,writeFileSync}=require('node:fs')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const offices=require('../docs/soctools_login/corporate-cities.json')
const modulePath=join(__dirname,'../static/soctools_login/geography.js')
const pagePath=join(__dirname,'render_check/detail.html')
const source=readFileSync(modulePath,'utf8').trim()
const data=JSON.parse(source.match(/^export default (.+);$/)[1])
data.siteCities=offices.map(row=>row.city)
data.cities=Object.fromEntries(offices.map(row=>[row.city,row.center]))
assert.equal(Object.keys(data.cities).length,offices.length,'Duplicate office city')
assert.equal(new Set(offices.map(row=>row.center.join(','))).size,offices.length,'Duplicate center')
const records=data.additionalCitySources.records
for(const name of Object.keys(records))if(!Object.hasOwn(data.cities,name))delete records[name]

// Inline the same geography for the offline comparison. Keep evidence out of both payloads.
const json=JSON.stringify(data).replaceAll('<','\\u003c')
const page=readFileSync(pagePath,'utf8')
const match=/^const data=\{.+\};$/gm
assert.equal(page.match(match)?.length,1,'Expected one embedded geography object')
writeFileSync(modulePath,'export default '+json+';\n')
writeFileSync(pagePath,page.replace(match,()=> 'const data='+json+';'))
