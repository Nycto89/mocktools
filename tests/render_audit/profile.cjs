// Run against either flavor of the standalone rendering server.
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const baseURL = process.argv[2] || 'http://127.0.0.1:8765/'
const build = process.argv[3] || 'Candidate'
assert.match(baseURL, /^http:\/\/127\.0\.0\.1:\d+\/?$/)
assert.ok(['Baseline','Candidate'].includes(build))

;(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH, headless:true,
    args:['--disable-background-networking','--no-first-run','--no-proxy-server']})
  try {
    const page = await browser.newPage({baseURL,viewport:{width:1440,height:900}})
    const errors = []
    page.on('pageerror', e=>errors.push(e.message))
    page.on('request', r=>{
      if (new URL(r.url()).origin!==new URL(baseURL).origin || r.method()!=='GET') errors.push('Unexpected request')
    })
    await page.goto('/')
    assert.equal(await page.locator('#build').textContent(),build)
    const root = build==='Candidate' ? 'candidate' : '../..'
    for (const path of ['static/dashboard/motion.js','static/dashboard/tweaks.js','static/soctools_login/soctools.js']) {
      const response = await page.request.get('/'+path)
      assert.equal(response.status(),200)
      assert.deepEqual(await response.body(),readFileSync(resolve(__dirname,root,path)))
    }
    await page.locator('#start').click()
    await page.locator('#stage').waitFor({state:'hidden',timeout:85000})
    assert.equal(await page.locator('#message').textContent(),'')
    const summary = await page.locator('#summary').inputValue()
    assert.ok(summary.includes(build+' · '))
    assert.equal(await page.locator('#rows tr').count(),7)
    assert.equal(await page.locator('iframe').count(),0)
    assert.deepEqual(errors,[])
    console.log(summary)
    console.log('PASS build label, assets and seven scenes')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
