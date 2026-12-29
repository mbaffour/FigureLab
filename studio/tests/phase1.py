import asyncio, json, math, pathlib, sys, os
from playwright.async_api import async_playwright
from PIL import Image
BASE=pathlib.Path(os.environ.get('STUDIO_FIXTURES','/tmp/figurelab-studio-test'))
OUT=pathlib.Path(os.environ.get('STUDIO_RESULTS','/tmp/figurelab-studio-review')); OUT.mkdir(parents=True,exist_ok=True)
URL=os.environ.get('STUDIO_URL','http://127.0.0.1:8049')
ROOT=pathlib.Path(__file__).resolve().parents[2] if os.environ.get('STUDIO_ROOT') is None else pathlib.Path(os.environ['STUDIO_ROOT'])
( BASE/'triangle.obj').write_text('o triangle\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n')
( BASE/'unsafe.gltf').write_text('{"asset":{"version":"2.0"},"buffers":[{"uri":"https://example.com/file.bin","byteLength":4}]}')
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  errors=[];requests=[]
  page=await browser.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda r:requests.append(r.url))
  await page.goto(URL+'/')
  requests.clear() # landing page may request pre-existing Google Fonts
  await page.get_by_role('link',name='Open 3D Studio (preview)').click()
  await page.wait_for_selector('#objects li:nth-child(3)')
  await page.wait_for_timeout(500)
  assert await page.locator('#count').inner_text()=='3'
  await page.screenshot(path=str(OUT/'01-desktop-demo.png'),full_page=True)
  print('PASS landing link, 3 real objects rendered')
  await page.locator('#px').fill('2');await page.locator('#px').press('Tab')
  assert await page.locator('#px').input_value()=='2'
  await page.locator('#undo').click();assert await page.locator('#px').input_value()=='-2'
  await page.locator('#redo').click();assert await page.locator('#px').input_value()=='2'
  print('PASS transform undo/redo')
  await page.locator('#color').fill('#fa6622');await page.locator('#color').dispatch_event('change')
  await page.locator('#opacity').fill('0.5');await page.locator('#opacity').dispatch_event('change')
  assert await page.locator('#opacity').input_value()=='0.5'
  await page.locator('#material-reset').click();assert await page.locator('#opacity').input_value()=='1'
  print('PASS material edits and reset')
  await page.locator('#camera-mode').click();assert await page.locator('#camera-mode').inner_text()=='Orthographic'
  await page.locator('#camera-mode').click();assert await page.locator('#camera-mode').inner_text()=='Perspective'
  await page.locator('#shape').select_option('cube');await page.locator('#add').click();assert await page.locator('#count').inner_text()=='4'
  await page.locator('#remove').click();assert await page.locator('#count').inner_text()=='3'
  await page.locator('#undo').click();assert await page.locator('#count').inner_text()=='4'
  print('PASS camera mode, shape, deletion undo')
  for name in ['Box.glb','triangle.obj','slotted_disk.stl','1CRN.pdb']:
   await page.locator('#empty').click()
   before=int(await page.locator('#count').inner_text())
   await page.locator('#file').set_input_files(str(BASE/name))
   await page.wait_for_function(f"Number(document.querySelector('#count').textContent)==={before+1}")
   await page.wait_for_function("document.querySelector('#status').textContent.includes('Imported')")
   print('PASS import',name)
  await page.locator('#focus').click();await page.locator('#grid').uncheck();await page.wait_for_timeout(400)
  await page.screenshot(path=str(OUT/'02-pdb-import.png'),full_page=True)
  await page.locator('#file').set_input_files(str(BASE/'unsafe.gltf'))
  await page.wait_for_function("document.querySelector('#status').textContent.includes('External asset')")
  assert not any(r.startswith('https://example.com') for r in requests)
  print('PASS external GLTF asset rejected before request')
  await page.locator('#demo').click();await page.locator('#fit').click();await page.wait_for_timeout(300)
  await page.locator('#transparent').check();await page.locator('#width').fill('1200')
  async with page.expect_download() as d:
   await page.locator('#export').click()
  path=OUT/'03-export-transparent.png';await (await d.value).save_as(path)
  im=Image.open(path);alpha=im.getchannel('A')
  assert im.width==1200 and alpha.getextrema()==(0,255) and alpha.getbbox() is not None
  print('PASS real decoded transparent PNG', im.size, 'alpha range',alpha.getextrema())
  await page.locator('#transparent').uncheck()
  async with page.expect_download() as d:
   await page.locator('#export').click()
  path2=OUT/'04-export-opaque.png';await (await d.value).save_as(path2)
  assert Image.open(path2).getchannel('A').getextrema()==(255,255)
  print('PASS opaque PNG')
  composer=await browser.new_page(viewport={'width':1440,'height':1000})
  await composer.goto(URL+'/figure_lab.html')
  await composer.locator('#file-input').set_input_files(str(path))
  await composer.wait_for_function("Array.isArray(panelBounds) && panelBounds.length>0")
  assert await composer.get_by_text('03-export-transparent.png',exact=False).count() > 0
  await composer.wait_for_timeout(500)
  await composer.screenshot(path=str(OUT/'05-figurelab-import.png'),full_page=False)
  print('Composer image input accepted PNG; screenshot saved')
  ipad=await browser.new_page(viewport={'width':1024,'height':1366},is_mobile=True,has_touch=True,device_scale_factor=2)
  ipad.on('pageerror',lambda e:errors.append(str(e)))
  await ipad.goto(URL+'/studio/')
  await ipad.wait_for_selector('#objects li:nth-child(3)')
  await ipad.wait_for_timeout(300)
  assert await ipad.evaluate('document.documentElement.scrollWidth <= innerWidth') 
  await ipad.screenshot(path=str(OUT/'06-ipad-layout.png'),full_page=True)
  print('PASS iPad-width touch Chromium emulation no horizontal overflow')
  portrait=await browser.new_page(viewport={'width':768,'height':1024},is_mobile=True,has_touch=True,device_scale_factor=2)
  await portrait.goto(URL+'/studio/')
  await portrait.wait_for_selector('#objects li:nth-child(3)')
  assert await portrait.evaluate('document.documentElement.scrollWidth <= innerWidth')
  print('PASS iPad 768px layout')
  offline=await browser.new_page();await offline.goto((ROOT/'studio/index.html').as_uri())
  await offline.wait_for_selector('#objects li:nth-child(3)')
  print('PASS local file:// direct launch')
  print('page errors',errors);assert not errors
  print('external network requests',[r for r in requests if not r.startswith(URL)])
  assert all(r.startswith(URL) or r.startswith('blob:') or r.startswith('data:') for r in requests)
  await browser.close()
asyncio.run(main())
