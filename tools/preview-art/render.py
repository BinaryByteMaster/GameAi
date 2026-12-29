"""Renders block-style game banners with the /minecraft skill's renderer.

Usage: python render.py <skill folder> <work folder> <output folder> [names]
The skill folder is skills/minecraft. The work folder needs vendor/three
(three.module.js and addons from three@0.169.0) and the kit's fonts folder. The skill is MIT licensed:
https://github.com/artemnovitckii/claude-animation-skills
"""
import functools, http.server, io, pathlib, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright

W, H, K = 964, 314, 2
skill, work, out = map(pathlib.Path, sys.argv[1:4])
names = sys.argv[4:] or ['minecraft', 'dota2', 'cs2', 'cod', 'deltaforce']
src = (skill / 'template.html').read_text()


def swap(t, a, b):
    assert a in t, a
    return t.replace(a, b)


src = swap(src, '__DURATION__', '4').replace('__SPEC__', '{"lines":["",""]}')
src = src.replace('1080px', f'{W * K}px').replace('1920px', f'{H * K}px')
src = swap(src, 'width="1080" height="1920"', f'width="{W * K}" height="{H * K}"')
src = swap(src, 'const W = 1080, H = 1920', f'const W = {W * K}, H = {H * K}')
src = swap(src, 'antialias: true }', 'antialias: true, preserveDrawingBuffer: true }')
src = swap(src, 'camera.setViewOffset(W, H, 40, -60, W, H);', '')
# Minecraft: the skill's cottage, finished and lit, seen by a wide camera
cottage = swap(src, "renderAt(window.__hfThreeTime || 0);", """renderAt(3.55);
camera.fov = 18; camera.updateProjectionMatrix(); camera.position.set(17, 11, 39); camera.lookAt(.5, 6.2, 0); camera.updateMatrixWorld();
sky.position.copy(camera.position); renderer.render(scene, camera); window.DONE = 1;""")
# The others: the skill's renderer and sky, with the scenes in scenes.js
head, rest = src.split('// ------------------------------------------------------------ terrain:')
blocks = head + (pathlib.Path(__file__).parent / 'scenes.js').read_text() + '</script></div></body></html>'

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(work))
handler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    for n in names:
        html = cottage if n == 'minecraft' else blocks.replace('<head>', f'<head><script>window.SCENE="{n}"</script>', 1)
        (work / f'{n}.html').write_text(html)
        pg = br.new_page(viewport={'width': W * K, 'height': H * K})
        pg.on('console', lambda m: print(m.text[:300]))
        pg.on('pageerror', lambda e: print('ERROR', e))
        pg.goto(f'http://127.0.0.1:{srv.server_port}/{n}.html')
        pg.wait_for_function('window.DONE', timeout=90000)
        im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((W, H), Image.LANCZOS)
        im.save(out / f'{n}.jpg', quality=88, optimize=True, progressive=True)
        pg.close()
    br.close()
