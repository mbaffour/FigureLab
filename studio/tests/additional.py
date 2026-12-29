import asyncio, pathlib, json, base64, struct, os
from playwright.async_api import async_playwright
from PIL import Image,ImageChops
base=pathlib.Path(os.environ.get('STUDIO_FIXTURES','/tmp/figurelab-studio-test'))
root=pathlib.Path(__file__).resolve().parents[2]
glb=(base/'Box.glb').read_bytes()
n=struct.unpack_from('<I',glb,12)[0]
obj=json.loads(glb[20:20+n].decode())
m=struct.unpack_from('<I',glb,20+n)[0]
payload=glb[28+n:28+n+m]
obj['buffers'][0]['uri']='data:application/octet-stream;base64,'+base64.b64encode(payload).decode()
(base/'Box-embedded.gltf').write_text(json.dumps(obj))
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=await browser.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
  errors=[];page.on('pageerror', lambda e:errors.append(str(e)))
  await page.goto((root/'studio/index.html').as_uri())
  await page.wait_for_selector('#objects li:nth-child(3)')
  await page.locator('#empty').click()
  await page.locator('#file').set_input_files(str(base/'Box-embedded.gltf'))
  await page.wait_for_function("document.querySelector('#status').textContent.includes('Imported 1')")
  assert await page.locator('#count').inner_text()=='1'
  print('PASS genuine Khronos Box reconstructed as self-contained GLTF')
  await page.locator('#empty').click()
  transfer=await page.evaluate_handle("""() => {const dt = new DataTransfer();dt.items.add(new File(['o triangle\\nv 0 0 0\\nv 1 0 0\\nv 0 1 0\\nf 1 2 3\\n'],'dropped.obj'));return dt;}""")
  await page.locator('#viewport').dispatch_event('drop',{'dataTransfer':transfer})
  await page.wait_for_function("document.querySelector('#status').textContent.includes('Imported 1')")
  assert await page.locator('#count').inner_text()=='1'
  print('PASS browser drag/drop event import of OBJ')
  await page.locator('#demo').click();await page.wait_for_timeout(250)
  v=page.locator('#viewport canvas')
  before=await v.screenshot();box=await v.bounding_box()
  await page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);await page.mouse.down();await page.mouse.move(box['x']+box['width']/2+100,box['y']+box['height']/2-70,steps=5);await page.mouse.up();await page.wait_for_timeout(500)
  after=await v.screenshot();assert before!=after
  print('PASS drag orbit produces visibly changed canvas')
  await page.locator('#key').fill('0');await page.locator('#key').dispatch_event('input');await page.wait_for_timeout(200)
  darker=await v.screenshot();assert darker!=after
  print('PASS lighting adjustment visibly changes rendered canvas')
  assert not errors,errors
  await browser.close()
asyncio.run(main())
