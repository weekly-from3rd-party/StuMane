"""1枚ずつのWord(.docx)またはWordから書き出したPDFを、見開き(2ページを横に並べた1枚)のWordへ組み直す。

使い方:
  python3 tools/make_spreads.py <入力フォルダ or .docx> <出力.docx> [--dpi 250]

並べ方は公開サイト(read.html / spreads.json)の見本と同じ:
  [白, 1] [2, 3] [4, 5] ... 奇数ページが右。最後が左で終われば右は白。
入力フォルダ内の .docx はファイル名順に1冊として連結する。
"""
import sys, subprocess, tempfile, pathlib, argparse
from docx import Document
from docx.shared import Mm
from docx.enum.section import WD_ORIENT
from docx.enum.text import WD_BREAK, WD_ALIGN_PARAGRAPH
from PIL import Image

def to_pdf(src, outdir):
    subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(outdir), str(src)],
                   check=True, capture_output=True)
    return outdir / (src.stem + ".pdf")

def pdf_pages(pdf, outdir, dpi):
    prefix = outdir / pdf.stem
    subprocess.run(["pdftoppm", "-r", str(dpi), "-png", str(pdf), str(prefix)], check=True)
    return sorted(outdir.glob(pdf.stem + "-*.png"), key=lambda p: int(p.stem.rsplit("-", 1)[1]))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("out"); ap.add_argument("--dpi", type=int, default=250)
    a = ap.parse_args()
    src = pathlib.Path(a.src)
    files = sorted([*src.glob("*.docx"), *src.glob("*.pdf")]) if src.is_dir() else [src]
    files = [f for f in files if not f.name.startswith("~$")]
    if not files: sys.exit("docxが見つかりません")
    tmp = pathlib.Path(tempfile.mkdtemp())
    pages = []
    for f in files:
        d = tmp / f"{len(pages):05d}"; d.mkdir()
        pdf = f if f.suffix.lower() == ".pdf" else to_pdf(f, d)
        pages += pdf_pages(pdf, d, a.dpi)
    # 見本と同じ組: [None,1],[2,3],...
    seq = [None] + pages
    if len(seq) % 2: seq.append(None)
    spreads = [seq[i:i+2] for i in range(0, len(seq), 2)]

    # 見開きの用紙 = 元のページ2枚分（A4→A3横、B5→B4横）
    w0, h0 = Image.open(pages[0]).size
    H = round(h0 / a.dpi * 25.4, 1); W = round(2 * w0 / a.dpi * 25.4, 1)
    blank = tmp / "blank.png"
    if pages:
        w, h = Image.open(pages[0]).size
        Image.new("RGB", (w, h), "white").save(blank)
    doc = Document()
    s = doc.sections[0]
    s.orientation = WD_ORIENT.LANDSCAPE
    s.page_width, s.page_height = Mm(W), Mm(H)
    for m in ("top_margin", "bottom_margin", "left_margin", "right_margin"):
        setattr(s, m, Mm(0))
    s.header_distance = s.footer_distance = Mm(0)
    pw, ph = Mm(W - 1), Mm(H - 3)
    for k, (l, r) in enumerate(spreads):
        # 左右を1枚の見開き画像に合成（A3横の比率）
        L = Image.open(l or blank).convert("RGB"); R = Image.open(r or blank).convert("RGB")
        h = max(L.height, R.height); w = round(h * W / H)
        canvas = Image.new("RGB", (w, h), "white")
        for im, x0 in ((L, 0), (R, w // 2)):
            sc = min((w // 2) / im.width, h / im.height)
            im = im.resize((round(im.width * sc), round(im.height * sc)), Image.LANCZOS)
            canvas.paste(im, (x0 + (w // 2 - im.width) // 2, (h - im.height) // 2))
        sp = tmp / f"spread_{k:03d}.jpg"; canvas.save(sp, quality=90)
        p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pf = p.paragraph_format; pf.space_before = pf.space_after = 0
        pf.page_break_before = k > 0
        p.add_run().add_picture(str(sp), width=pw, height=ph)
    doc.save(a.out)
    print(f"{len(files)}ファイル / {len(pages)}ページ → {len(spreads)}見開き: {a.out}")

if __name__ == "__main__":
    main()
