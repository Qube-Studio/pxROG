# 单文件离线版：脚本、样式、字体、音频全部内嵌进一个 HTML，双击即可游玩
# 用法：python3 tools/build_offline.py [输出路径]（默认 dist/pxrog-offline.html）
import base64, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'dist' / 'pxrog-offline.html'
out.parent.mkdir(parents=True, exist_ok=True)
b64 = lambda p: base64.b64encode((root / p).read_bytes()).decode('ascii')
html = (root / 'index.html').read_text('utf-8')
css = (root / 'style.css').read_text('utf-8')
for f in ['pxrog-pixel-12px-sc.woff2', 'press-start-2p.woff2']:
    o = f"url('assets/fonts/{f}')"
    assert css.count(o) == 1, f
    css = css.replace(o, f"url(data:font/woff2;base64,{b64('assets/fonts/' + f)})")
assert 'assets/' not in css
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>')
scripts = re.findall(r'<script src="([^"]+)"></script>', html)
assert scripts and scripts[0] == 'mod_workshop.js', scripts
# 音频以 base64 文本块内嵌，加载 audio.js 后转成 Blob 地址交给音频系统
blobs = ''.join(f'<script type="text/plain" id="pxrog-{k}">{b64("assets/audio/" + k + ".mp3")}</script>\n' for k in ['bgm', 'boss', 'sfx'])
override = """<script>
(function () {
    function url(id) {
        var el = document.getElementById(id); if (!el) return null;
        var bin = atob(el.textContent.trim()), n = bin.length, u8 = new Uint8Array(n);
        for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
        el.textContent = '';
        return URL.createObjectURL(new Blob([u8], { type: 'audio/mpeg' }));
    }
    try {
        AudioSystem.TRACK_SRC = { bgm: url('pxrog-bgm'), boss: url('pxrog-boss') };
        AudioSystem.SFX_SRC = url('pxrog-sfx');
    } catch (e) { console.warn('内嵌音频解码失败，改用合成音', e); }
})();
</script>"""
for i, s in enumerate(scripts):
    js = (root / s).read_text('utf-8')
    assert '</script' not in js.lower() and '<!--' not in js, s
    tag = f'<script src="{s}"></script>'
    rep = ('' if i else blobs) + '<script>\n' + js + '\n</script>'
    if s == 'audio.js': rep += '\n' + override
    html = html.replace(tag, rep)
lic = ''.join((root / 'assets/fonts' / f).read_text('utf-8') + '\n\n' for f in ['LICENSE-FusionPixel.txt', 'LICENSE-PressStart2P.txt'])
assert '</script' not in lic.lower()
html = html.replace('</body>', '<script type="text/plain" id="font-licenses">\n' + lic + '</script>\n</body>')
html = html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- 肉鸽战机 pxROG 单文件离线版：用浏览器打开即可游玩。字体：Fusion Pixel（PxROG Pixel 子集）与 Press Start 2P，均为 SIL OFL 1.1，授权全文见文末 font-licenses；音效素材：SFX Kit by Wyzowl，CC0 1.0。 -->', 1)
assert 'src="' not in re.sub(r'<script type="text/plain"[^>]*>.*?</script>', '', html, flags=re.S).split('<body>')[0]
out.write_text(html, 'utf-8')
print('written', out, round(out.stat().st_size / 1e6, 2), 'MB')
