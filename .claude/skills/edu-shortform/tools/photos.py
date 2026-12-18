#!/usr/bin/env python3
"""위키미디어 공용 자유 이용 사진 검색/다운로드.
search: python3 photos.py search <key> "<검색어>"  -> photos/cand/<key>_N.jpg + 후보 시트 photos/cand/<key>_sheet.jpg
pick:   python3 photos.py pick <key> <N>          -> photos/<key>.jpg + credits.json 기록
"""
import sys, json, os, re, urllib.request, urllib.parse, html
from PIL import Image, ImageDraw, ImageFont
UA = {"User-Agent": "edu-shortform-builder/0.1 (educational video tool)"}
OK = re.compile(r"^(CC0|CC BY(-SA)? ?[0-9.]*|Public domain|PD.*|CC BY-SA.*|CC BY .*)", re.I)
D = "photos/cand"; os.makedirs(D, exist_ok=True)
import time, urllib.error
def get(url):
    for i in range(8):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read(); time.sleep(1.5); return r
        except urllib.error.HTTPError as e:
            if e.code != 429 or i == 7: raise
            time.sleep(10 * (i + 1))
def strip(s): return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()
def search(key, q, n=6):
    p = dict(action="query", format="json", generator="search", gsrnamespace=6, gsrlimit=20, gsrsearch=q + " filetype:bitmap",
             prop="imageinfo", iiprop="url|size|extmetadata", iiurlwidth=330)
    data = json.loads(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(p)))
    pages = sorted(data.get("query", {}).get("pages", {}).values(), key=lambda x: x.get("index", 99))
    out = []
    for pg in pages:
        ii = pg["imageinfo"][0]; m = ii.get("extmetadata", {})
        lic = strip(m.get("LicenseShortName", {}).get("value"))
        if ii["width"] < 1200 or not OK.match(lic): continue
        out.append(dict(title=pg["title"], url=ii["thumburl"], full=ii["thumburl"].replace("/330px-", "/1920px-"), page=ii["descriptionurl"], license=lic,
                        artist=strip(m.get("Artist", {}).get("value"))[:80], w=ii["width"], h=ii["height"]))
        if len(out) >= n: break
    thumbs = []
    for i, c in enumerate(out):
        f = f"{D}/{key}_{i}.jpg"; open(f, "wb").write(get(c["url"])); thumbs.append(f)
    json.dump(out, open(f"{D}/{key}.json", "w"), ensure_ascii=False, indent=1)
    # 후보 시트 (번호 표시)
    if thumbs:
        tw, th = 320, 200; sheet = Image.new("RGB", (tw * 4, th * ((len(thumbs) + 3) // 4)), "white")
        try: fnt = ImageFont.truetype("/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc", 36)
        except OSError:
            try: fnt = ImageFont.truetype("arial.ttf", 36)
            except OSError: fnt = ImageFont.load_default()
        for i, f in enumerate(thumbs):
            im = Image.open(f).convert("RGB"); im.thumbnail((tw, th))
            sheet.paste(im, ((i % 4) * tw, (i // 4) * th)); d = ImageDraw.Draw(sheet)
            d.text(((i % 4) * tw + 8, (i // 4) * th + 4), str(i), font=fnt, fill="yellow", stroke_width=3, stroke_fill="black")
        sheet.save(f"{D}/{key}_sheet.jpg", quality=70)
    print(key, q, "->", len(thumbs), "candidates")
def pick(key, n):
    c = json.load(open(f"{D}/{key}.json"))[int(n)]
    open(f"photos/{key}_raw", "wb").write(get(c["full"] if c["w"] > 1920 else c["page"].replace("https://commons.wikimedia.org/wiki/", "https://commons.wikimedia.org/wiki/Special:FilePath/")))
    Image.open(f"photos/{key}_raw").convert("RGB").save(f"photos/{key}.jpg", quality=92); os.remove(f"photos/{key}_raw")
    cr = json.load(open("credits.json")) if os.path.exists("credits.json") else {}
    cr[key] = c; json.dump(cr, open("credits.json", "w"), ensure_ascii=False, indent=1)
if __name__ == "__main__":
    {"search": search, "pick": pick}[sys.argv[1]](*sys.argv[2:])
