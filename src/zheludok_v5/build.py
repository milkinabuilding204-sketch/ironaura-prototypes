# Собирает исходники в один играбельный файл: python3 build.py
import os
P = os.path.dirname(os.path.abspath(__file__))
r = lambda f: open(os.path.join(P, f), encoding='utf-8').read()
h = r('src.html')
if os.path.exists(os.path.join(P, 'data.json')):
    h = h.replace('/*DATA*/', 'window.DATA=' + r('data.json'))
h = h.replace('/*SIM*/', r('sim.js')).replace('/*UI*/', r('ui.js'))
out = os.path.join(P, '..', '..', 'play', 'zheludok_v5.html')
open(out, 'w', encoding='utf-8').write(h)
print('zheludok_v5.html', len(h))
