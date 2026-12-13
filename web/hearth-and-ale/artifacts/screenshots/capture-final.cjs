const { chromium } = require('/home/jbqneto/.npm/_npx/9833c18b2d85bc59/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({executablePath: process.env.HEARTH_AND_ALE_CHROMIUM || '/home/jbqneto/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome', args:['--enable-gpu','--use-angle=vulkan','--enable-features=Vulkan']});
  try {
    for (const [width,height,name] of [[1920,1080,'final-1920.png'],[1280,720,'hud-1280.png']]) {
      const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:1});
      const errors=[];
      page.on('pageerror',error=>errors.push(String(error)));
      page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});
      await page.goto('http://127.0.0.1:4218/');
      await page.waitForSelector('canvas');
      await page.waitForTimeout(700);
      await page.screenshot({path:'artifacts/screenshots/'+name});
      console.log(JSON.stringify({name,viewport:page.viewportSize(),errors}));
      await page.close();
    }
  } finally { await browser.close(); }
})();
