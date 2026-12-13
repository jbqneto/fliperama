const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.HEARTH_AND_ALE_CHROMIUM,
    args: process.env.HEARTH_AND_ALE_VULKAN ? ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan'] : [],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text());
    });
    const state = () => p.evaluate(() => JSON.parse(localStorage['hearth-ale-save-v1']).state);
    const click = (name) => p.getByRole('button', { name }).first().click();
    await p.goto(process.env.HEARTH_AND_ALE_GAME_URL || 'http://127.0.0.1:5173/');
    await p.waitForSelector('canvas');
    console.log(b.version(), await p.evaluate(() => !!document.querySelector('canvas').getContext('webgl2')));
    await p.screenshot({ path: 'docs/evidence/inicio.png' });
    await p.locator('.hire').nth(3).click();
    await click('Mesas');
    await click('Comprar mesa');
    assert(await p.getByRole('button', { name: 'Célula 0,0:' }).isDisabled());
    assert.equal((await state()).cash, 500);
    await p.mouse.click(500, 300);
    await p.waitForTimeout(300);
    assert.equal((await state()).cash, 500);
    await p.mouse.move(500, 467);
    await p.waitForTimeout(500);
    await p.screenshot({ path: 'docs/evidence/grade.png' });
    await click('Célula 3,7:');
    assert.equal((await state()).cash, 455);
    await click('Mesa anterior');
    await click('Mover');
    await click('Célula 4,7:');
    assert.equal((await state()).tables.at(-1).center.x, 4);
    await click('Vender');
    assert.equal((await state()).cash, 477);
    await click('Abrir taverna');
    await click('Pausa');
    let tick = (await state()).tick;
    await p.waitForTimeout(500);
    assert.equal((await state()).tick, tick);
    await click('Finanças');
    await click('8×');
    await p.waitForFunction(() => JSON.parse(localStorage['hearth-ale-save-v1']).state.tick > 30);
    await p.screenshot({ path: 'docs/evidence/partida.png', fullPage: true });
    await p.getByText('Abrir taverna').waitFor({ timeout: 120000 });
    let s = await state();
    console.log(s.history, errors);
    assert.equal(s.history[0].wages, 35);
    assert.equal(s.history[0].satisfaction, 57);
    assert.equal(s.history[0].served, 17);
    assert.equal(s.cash, 477 + s.history[0].profit);
    await p.reload();
    await p.waitForSelector('canvas');
    assert.deepEqual(await state(), s);
    await p.setViewportSize({ width: 1920, height: 1080 });
    await p.waitForTimeout(500);
    await p.screenshot({ path: 'docs/evidence/sala-1080.png' });
    assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
    await click('Mesas');
    await click('Comprar mesa');
    const rect = await p.locator('canvas').boundingBox();
    await p.mouse.click(rect.x + rect.width * 0.39, rect.y + rect.height * 0.72);
    await p.waitForTimeout(300);
    assert.equal((await state()).tables.length, 3);
    await p.mouse.move(1100, 540);
    await p.mouse.down();
    await p.mouse.move(655, 540, { steps: 4 });
    await p.mouse.up();
    await p.mouse.wheel(0, 240);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: 'docs/evidence/rotacao.png' });
    await p.setViewportSize({ width: 1280, height: 720 });
    // Isolated rendering fixture. No change to in-game seating limits.
    await p.evaluate(() => {
      const save = JSON.parse(localStorage['hearth-ale-save-v1']);
      Object.assign(save.state, {
        phase: 'open',
        tick: 0,
        nextArrival: 120,
        nextId: 100,
        departures: Array.from({ length: 17 }, (_, i) => {
          const x = 1 + (i % 9),
            z = i < 9 ? 1 : 8;
          return {
            id: 50 + i,
            position: { x, z },
            route: Array.from({ length: 110 }, (_, n) => ({ x: x + (n % 2), z })),
          };
        }),
      });
      localStorage['hearth-ale-save-v1'] = JSON.stringify(save);
    });
    await p.reload();
    await p.waitForSelector('canvas');
    await click('2×');
    await p.waitForTimeout(3000);
    const load = await state();
    assert.equal(load.departures.length + load.employees.length, 20);
    console.log(
      await p.evaluate(async () => {
        const canvas = document.querySelector('canvas'),
          gl = canvas.getContext('webgl2');
        const gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
        const start = performance.now();
        let frames = 0;
        const clear = gl.clear.bind(gl);
        gl.clear = (mask) => {
          if (mask & gl.COLOR_BUFFER_BIT && gl.getParameter(gl.FRAMEBUFFER_BINDING) === null) frames++;
          clear(mask);
        };
        while (performance.now() - start < 5000) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
        }
        gl.clear = clear;
        return {
          gpu,
          frames,
          elapsed: performance.now() - start,
          width: canvas.width,
          height: canvas.height,
        };
      }),
    );
    await p.screenshot({ path: 'docs/evidence/carga.png' });
    assert.deepEqual(errors, []);
    console.log('OK');
  } finally {
    await b.close();
  }
})();
