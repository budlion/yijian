// Exercise real input and storage on a fresh browser context for each scenario.
// The same scripts also run in a disposable WKWebView on macOS.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')

async function scenario(browser, name) {
  const page=await browser.newPage({viewport:{width:1120,height:790}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try {
    await page.goto(pathToFileURL(join(__dirname,'../Web/index.html')).href)
    await page.waitForFunction(()=>document.querySelector('.shelf') && typeof start==='function')
    await page.addScriptTag({content:readFileSync(join(__dirname,'webkit-'+name+'.js'),'utf8')})
    await page.waitForFunction(()=>typeof window.report==='string',null,{timeout:90000})
    const report=await page.evaluate(()=>JSON.parse(window.report))
    console.log(name,report)
    assert.deepEqual(report.errors,[])
    assert.ok(report.ok.length>0,'No checks completed')
    assert.deepEqual(errors,[])
  } finally {
    await page.close()
  }
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try {
    for(const name of ['players','type','interaction','tasks']) await scenario(browser,name)
  } finally { await browser.close() }
})().catch(error=>{console.error(error);process.exitCode=1})
