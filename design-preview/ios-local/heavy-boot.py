# Swaps the loading screen's mark for Heavy's dumbbell (the same one as the app icon) in a built
# index.html (the copy the iOS app ships, ios/App/App/public/index.html), lifted in a slow rep.
# Usage: python3 heavy-boot.py path/to/index.html
import re, sys
p = sys.argv[1]
s = open(p).read()
bell = '''<svg viewBox="0 0 100 64" style="width:96px">
    <ellipse class="kbs" cx="50" cy="60" rx="34" ry="2.6"/>
    <g class="kb" fill="#fff">
      <rect x="27" y="23.5" width="46" height="7.6" rx="2.3"/>
      <rect x="13.4" y="6.5" width="10.2" height="41" rx="3.9"/><rect x="76.4" y="6.5" width="10.2" height="41" rx="3.9"/>
      <rect x="4.4" y="12.4" width="7.4" height="29.3" rx="3.1"/><rect x="88.2" y="12.4" width="7.4" height="29.3" rx="3.1"/>
      <rect x="0" y="21.1" width="4.4" height="11.7" rx="1.9"/><rect x="95.6" y="21.1" width="4.4" height="11.7" rx="1.9"/>
    </g>
  </svg>
  <style>
    #boot .kb{transform-box:fill-box;transform-origin:center;animation:kb-in .5s cubic-bezier(.3,1.4,.5,1) both,kb-rep 1.3s ease-in-out .7s infinite}
    #boot .kbs{fill:#fff;opacity:.12;transform-box:fill-box;transform-origin:center;animation:kb-sh 1.3s ease-in-out .7s infinite}
    @keyframes kb-in{from{transform:translateY(-14px) scale(.9);opacity:0}}
    @keyframes kb-rep{50%{transform:translateY(-8px)}}
    @keyframes kb-sh{50%{transform:scaleX(.75);opacity:.05}}
    @media (prefers-reduced-motion:reduce){#boot .kb,#boot .kbs{animation:none}}
  </style>'''
s2, n = re.subn(r'<svg viewBox="80 140 352 250">.*?</svg>', bell, s, count=1, flags=re.S)
if n != 1: sys.exit('no boot mark in ' + p)
open(p, 'w').write(s2)
print('boot: dumbbell')
