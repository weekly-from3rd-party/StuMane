"""部品と予算の表（parts-budget.xlsx）を作る。

価格は 2026-11-27 時点で調べた値。「状態」列の意味:
  確認済 … 販売ページのデータを直接読んだ
  検索   … 検索結果に出た価格（販売ページは直接読めていない）
  目安   … 似た構成の実例や公式の見積サンプルからの推定
  要確認 … 発注前に必ず確かめる（在庫切れ・未選定・規約未確認など）
使い方: python3 build_budget.py → parts-budget.xlsx（そのあと LibreOffice で再計算する）
"""
import pathlib
from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HERE = pathlib.Path(__file__).parent
OUT = HERE / "parts-budget.xlsx"
FONT = "Arial"
BLUE = "0000FF"
YELLOW = PatternFill("solid", fgColor="FFFF00")
HEAD = PatternFill("solid", fgColor="DDE3EA")
THIN = Side(style="thin", color="B0B7C0")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
STATUS_FILL = {"確認済": "E2F0D9", "検索": "EAF1FB", "目安": "FFF2CC", "要確認": "FBE2D5"}

# (カテゴリ, 部品, 仕様・選び方, 数量, 単価円, 単価USD, 購入先, 状態, 根拠・メモ)
ITEMS = [
    ("コントローラ・電源", "Auto-KDK 無線版コントローラ 2枚セット（コンスルー付き）", "nRF52840・ZMK。発注前に「無線版」を選んでいるか再確認", 1, 9000, None,
     "BOOTH のぎけす屋", "確認済", "BOOTH 商品 6604431 のバリエーション「無線版コントローラ x2セット (コンスルー付き)」9,000円"),
    ("コントローラ・電源", "Li-Po 電池", "保護回路付き 1S・400mAh 以上・6×31×52mm 以内・PH 2ピン(2mm)。挿す前に＋−を確認", 2, 1540, None,
     "スイッチサイエンス等", "要確認", "スイッチサイエンス SKU3118（400mAh・PH 2ピン）税込1,540円。検索時は在庫切れ。サイズ 6×31×52mm に収まるかも要確認"),
    ("基板（JLCPCB）", "基板 5枚＋部品実装 2枚（ダイオード）", "Auto-KDK の Generate で出るデータで発注。左右で2枚", 1, None, 42,
     "JLCPCB", "目安", "Auto-KDK tips/price.md の見積サンプル: PCBA(2枚) 40%分割 39 USD / 60%分割 44 USD。53キーなので中間"),
    ("基板（JLCPCB）", "Choc V2 用ホットスワップソケット（JLCPCB で実装）", "Kailh CPG135001S30（JLCPCB 部品番号 C5333465、拡張部品）。53個＋予備", 60, None, 0.15,
     "JLCPCB 部品ライブラリ", "要確認", "LCSC 参考価格 0.0742〜0.1491 USD。在庫0の表示もあり。在庫が無ければ Global Sourcing か部品送付（JLCPCB発注メモ参照）"),
    ("基板（JLCPCB）", "拡張部品の追加料金", "ソケットが「拡張部品」扱いのため。金額は発注画面で確認", 1, None, 3,
     "JLCPCB", "要確認", "拡張部品は1種類ごとに追加料金がかかる。金額は jlcpcb.com を読めなかったため未確認"),
    ("基板（JLCPCB）", "基板の送料", "OCS などの安い便", 1, None, 14,
     "JLCPCB", "目安", "Auto-KDK tips/price.md: PCBA送料 12〜16 USD"),
    ("ケース（JLC3DP）", "ケース 上下×左右（4点）", "レジン（LEDO6060 等）。Choc V2 はケースが薄いので MX より少し安い", 1, None, 40,
     "JLC3DP", "目安", "Auto-KDK tips/price.md: 40%分割 11+11+9+9＝40 USD / 60%分割 65 USD（いずれも MX）。Choc V2 は安くなると記載"),
    ("ケース（JLC3DP）", "ケースの送料", "", 1, None, 10,
     "JLC3DP", "目安", "Auto-KDK tips/price.md: ケース送料 10 USD"),
    ("トラックボール", "14mm マウスセンサーモジュール", "Auto-KDK 指定品（PAW3222）。汎用の PMW3610 モジュールは使わない", 1, 4500, None,
     "BOOTH のぎけす屋", "確認済", "BOOTH 商品 6520217「モジュール単体」4,500円（FFCコネクタ変換基板付きは 5,000円。Auto-KDK では単体で足りる想定）"),
    ("トラックボール", "トラックボール 34mm", "親指用 34mm。エレコム・ペリックス等の交換用ボール", 1, 2189, None,
     "遊舎工房・家電量販店", "検索", "ペリックス製 34mm（遊舎工房の店頭価格 2,189円・記事）。エレコム M-B1RD は 2,585円"),
    ("トラックボール", "2mm セラミックボール（支持球）", "3個。木工用ボンドで固定", 3, 50, None,
     "BOOTH 等", "目安", "keyball トラックボールケース（BOOTH）のオプション「2mmセラミックボール3個」+150円"),
    ("トラックボール", "FFC ケーブル 0.5mm ピッチ・6ピン・同一面", "長さ約 200mm（8インチ）。センサー→右コントローラの縦横距離 約145mm＋50mm", 1, 1000, None,
     "DigiKey 等", "要確認", "DigiKey: 127mm 品 605円 / 152mm 品 1,170円（どちらも短い）。200mm 前後の同一面品を探す"),
    ("スイッチ・キーキャップ", "Kailh Choc V2 スイッチ 35本入り", "53キー＋予備 → 2袋（70本）。軸の種類（リニア/タクタイル）は好みで", 2, 2156, None,
     "遊舎工房", "検索", "遊舎工房 Kailh Choc V2（35本入り）税込2,156円。銘柄により 35本 4,550円 などもある"),
    ("スイッチ・キーキャップ", "キーキャップ（MX 軸・薄型・19mm ピッチ用）1U × 53個以上", "全キー 1U。親指は回転配置。MX 軸で Choc V2 に付くもの", 1, 6000, None,
     "未定（BOOTH・メーカーズ等）", "要確認", "未選定。Choc V2 専用の低背キャップは BOOTH で 42個 2,200〜4,660円の例（17mmピッチ用なので不可）"),
    ("その他", "ゴム足（滑り止め）", "", 1, 300, None, "100円ショップ等", "目安", ""),
    ("その他", "国内の送料（BOOTH・遊舎工房・DigiKey など）", "まとめ買いで減らせる", 1, 1500, None, "", "目安", "店ごとに数百円"),
]


def style_range(ws, ref, **kw):
    for row in ws[ref]:
        for c in row:
            for k, v in kw.items():
                setattr(c, k, v)


def main():
    wb = Workbook()
    ws = wb.active
    ws.title = "部品と予算"
    ws["A1"] = "提案B（Choc V2 19mm・無線分割・右手34mmトラボ）部品と予算"
    ws["A1"].font = Font(name=FONT, bold=True, size=14)
    ws["A2"] = "価格は 2026-11-27 時点。黄色のセルは入力欄（青字）。小計と合計は式で計算する。"
    ws["A2"].font = Font(name=FONT, size=9, color="555555")

    ws["A4"] = "為替レート（円/USD）"
    ws["C4"] = 159.5
    ws["C4"].number_format = "0.0"
    ws["C4"].font = Font(name=FONT, color=BLUE, bold=True)
    ws["C4"].fill = YELLOW
    ws["C4"].comment = Comment("日本銀行の公表値 2026-11-17 17:00 時点 159.33〜159.35円、11月中旬は 159円台。"
                               "カード決済の手数料分を少し上乗せして 159.5円とした。発注時のレートに書き換える。", "Claude")
    ws["D4"] = "← 発注時のレートに書き換える"
    ws["A5"] = "予備費の割合"
    ws["C5"] = 0.1
    ws["C5"].number_format = "0%"
    ws["C5"].font = Font(name=FONT, color=BLUE, bold=True)
    ws["C5"].fill = YELLOW
    ws["D5"] = "← 価格の上振れ・買い直し用"

    headers = ["カテゴリ", "部品", "仕様・選び方", "数量", "単価（円）", "単価（USD）", "小計（円）",
               "購入先", "状態", "根拠・メモ"]
    hr = 7
    for i, h in enumerate(headers, 1):
        c = ws.cell(row=hr, column=i, value=h)
        c.font = Font(name=FONT, bold=True)
        c.fill = HEAD
        c.border = BOX
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

    first = hr + 1
    for n, (cat, name, spec, qty, jpy, usd, shop, status, note) in enumerate(ITEMS):
        r = first + n
        vals = [cat, name, spec, qty, jpy, usd, None, shop, status, note]
        for i, v in enumerate(vals, 1):
            c = ws.cell(row=r, column=i, value=v)
            c.font = Font(name=FONT, color=BLUE if i in (4, 5, 6) else "000000")
            c.border = BOX
            c.alignment = Alignment(vertical="top", wrap_text=i in (2, 3, 8, 10))
        ws.cell(row=r, column=4).number_format = "#,##0"
        ws.cell(row=r, column=5).number_format = "#,##0;(#,##0);-"
        ws.cell(row=r, column=6).number_format = "#,##0.00;(#,##0.00);-"
        g = ws.cell(row=r, column=7, value=f"=D{r}*(E{r}+F{r}*$C$4)")
        g.number_format = "#,##0;(#,##0);-"
        g.font = Font(name=FONT)
        ws.cell(row=r, column=9).fill = PatternFill("solid", fgColor=STATUS_FILL[status])
    last = first + len(ITEMS) - 1

    r = last + 2
    rows = [
        ("合計（予備費なし）", f"=SUM(G{first}:G{last})"),
        ("予備費", f"=G{r}*$C$5"),
        ("合計（予備費込み）", f"=G{r}+G{r + 1}"),
        ("うち USD 払い（JLCPCB・JLC3DP）", f"=SUMPRODUCT(D{first}:D{last},F{first}:F{last})*$C$4"),
        ("うち「確認済」の部品", f'=SUMIFS(G{first}:G{last},I{first}:I{last},"確認済")'),
        ("うち「要確認」の部品", f'=SUMIFS(G{first}:G{last},I{first}:I{last},"要確認")'),
    ]
    for i, (label, formula) in enumerate(rows):
        ws.cell(row=r + i, column=6, value=label).font = Font(name=FONT, bold=i in (0, 2))
        c = ws.cell(row=r + i, column=7, value=formula)
        c.number_format = "#,##0"
        c.font = Font(name=FONT, bold=i in (0, 2))
        c.border = BOX
    usd_row = r + 3
    ws.cell(row=usd_row, column=8, value=f"=SUMPRODUCT(D{first}:D{last},F{first}:F{last})")
    ws.cell(row=usd_row, column=8).number_format = '#,##0.00" USD"'
    ws.cell(row=usd_row, column=8).font = Font(name=FONT)

    lr = r + len(rows) + 1
    ws.cell(row=lr, column=1, value="状態の意味").font = Font(name=FONT, bold=True)
    legend = [("確認済", "販売ページのデータを直接読んだ"), ("検索", "検索結果に出た価格（販売ページは直接読めていない）"),
              ("目安", "似た構成の実例や Auto-KDK 公式の見積サンプルからの推定"),
              ("要確認", "発注前に必ず確かめる（在庫切れ・未選定・規約未確認など）")]
    for i, (k, v) in enumerate(legend, 1):
        a = ws.cell(row=lr + i, column=1, value=k)
        a.fill = PatternFill("solid", fgColor=STATUS_FILL[k])
        a.font = Font(name=FONT)
        ws.cell(row=lr + i, column=2, value=v).font = Font(name=FONT)

    widths = [16, 34, 40, 6, 11, 11, 12, 18, 9, 60]
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = f"A{first}"
    for row in ws.iter_rows(min_row=1, max_row=6):
        for c in row:
            if c.font.name != FONT:
                c.font = Font(name=FONT, bold=c.font.bold, size=c.font.size, color=c.font.color)

    # ---- JLCPCB 発注メモ ----
    m = wb.create_sheet("JLCPCB発注メモ")
    memo = [
        ("JLCPCB・JLC3DP 発注メモ（Choc V2 用ソケットの扱い）", True),
        ("", False),
        ("方針: Choc V2 用ソケットは JLCPCB に実装してもらう（ユーザー決定）。", True),
        ("", False),
        ("■ ソケットを用意する方法（上から順に試す）", True),
        ("1. JLCPCB の部品ライブラリで C5333465（Kailh CPG135001S30）を探し、在庫があれば BOM にそのまま入れる（拡張部品扱い）。", False),
        ("2. 在庫が無ければ、JLCPCB の「Global Sourcing」や事前購入（Pre-order）で同じ部品を取り寄せて、部品ライブラリに入れる。", False),
        ("   ※ 取り寄せた部品は JLCPCB の PCBA にしか使えず、手元には送ってもらえない。", False),
        ("3. それでも駄目なら、日本で買ったソケットを JLCPCB に送る（海外からの部品委託）。手数料・保証金・通関の手間がかかるので最後の手段。", False),
        ("   検索で分かった委託の費用（中国本土への輸入として書かれたもの。日本からの場合は未確認）:", False),
        ("   ・手数料: 申告額の 2%（返金なし） ・輸入税と VAT: 申告額＋関税の 13% を保証金として預け、PCBA で使った後に返金", False),
        ("   ・委託部品は JLCPCB で品質・動作の検査をしない。", False),
        ("", False),
        ("■ 発注前に確認すること", True),
        ("・Auto-KDK の Switch Type が Choc V2(19mm) になっているか。コントローラが「無線版」か。", False),
        ("・BOM（部品表）にダイオード（1N4148W）とソケット（C5333465）の両方が入っているか。", False),
        ("・ソケットの数: 左28＋右25＝53個（予備は JLCPCB 側の消耗分として数個多めに必要な場合あり）。", False),
        ("・部品の向き（CPL）: JLCPCB の確認画面でソケットとダイオードの向きを目で確認する。", False),
        ("・送料の安い便（OCS 等）を選ぶ。基板とケースは別々に届く。", False),
        ("", False),
        ("■ まだ確認できていないこと", True),
        ("・jlcpcb.com の手順ページ（このセッションのネットワーク設定で読めなかった）。拡張部品の追加料金、C5333465 の現在の在庫と価格。", False),
        ("・日本から部品を送る場合の手数料・関税・所要日数。", False),
    ]
    for i, (t, bold) in enumerate(memo, 1):
        c = m.cell(row=i, column=1, value=t)
        c.font = Font(name=FONT, bold=bold, size=13 if i == 1 else 11)
    m.column_dimensions["A"].width = 120

    # ---- 出典 ----
    s = wb.create_sheet("出典")
    srcs = [
        ("Auto-KDK 無線版コントローラ（BOOTH 6604431）", "https://booth.pm/ja/items/6604431"),
        ("14mm マウスセンサーモジュール（BOOTH 6520217）", "https://booth.pm/ja/items/6520217"),
        ("Auto-KDK 見積サンプル（tips/price.md）", "https://github.com/sekigon-gonnoc/auto-kdk/blob/master/tips/price.md"),
        ("Auto-KDK README（PCBA は MX ソケットのみ、Choc は事前送付）", "https://github.com/sekigon-gonnoc/auto-kdk"),
        ("Auto-KDK トラックボールの部品表", "https://github.com/sekigon-gonnoc/auto-kdk/blob/master/manual/TrackBall.md"),
        ("JLCPCB 部品 C5333465（Kailh CPG135001S30）", "https://jlcpcb.com/partdetail/Kailh-CPG135001S30/C5333465"),
        ("LCSC C5333465", "https://www.lcsc.com/product-image/C5333465.html?whichImg=0"),
        ("JLCPCB 海外からの部品委託ガイド", "https://jlcpcb.com/help/article/how-to-consign-parts-to-jlcpcb"),
        ("JLCPCB 委託部品の規約", "https://jlcpcb.com/help/article/consignment-part-terms-conditions"),
        ("遊舎工房 Kailh Choc V2", "https://shop.yushakobo.jp/en/products/kailh-choc-v2-red"),
        ("スイッチサイエンス Li-Po 400mAh（SKU3118）", "https://www.switch-science.com/products/3118"),
        ("DigiKey FFC 6ピン 0.5mm 127mm（Parlex 050R6-127B）", "https://www.digikey.jp/en/products/detail/parlex-usa-llc/050R6-127B/660046"),
        ("DigiKey FFC 6ピン 0.5mm 152mm（Molex 0150200061）", "https://www.digikey.jp/en/products/detail/molex/0150200061/2817726"),
        ("ペリックス 34mm ボール（遊舎工房入荷の記事）", "https://akiba-pc.watch.impress.co.jp/docs/news/news/1641174.html"),
        ("エレコム トラックボール用交換ボール", "https://www.elecom.co.jp/category/cat_track-ball-accessory/"),
        ("keyball トラックボールケース（2mm セラミックボール オプション）", "https://booth.pm/ja/items/6103787"),
        ("低背キーキャップの例（BOOTH 7837912、17mm ピッチ用）", "https://booth.pm/en/items/7837912"),
        ("日本銀行 外国為替市況 2026-11-17", "https://www.boj.or.jp/en/statistics/market/forex/fxdaily/fxlist/fx261117.pdf"),
    ]
    s["A1"], s["B1"] = "内容", "URL"
    for c in (s["A1"], s["B1"]):
        c.font = Font(name=FONT, bold=True)
        c.fill = HEAD
    for i, (a, b) in enumerate(srcs, 2):
        s.cell(row=i, column=1, value=a).font = Font(name=FONT)
        c = s.cell(row=i, column=2, value=b)
        c.hyperlink = b
        c.font = Font(name=FONT, color="0563C1", underline="single")
    s.column_dimensions["A"].width = 58
    s.column_dimensions["B"].width = 90

    wb.save(OUT)
    print("saved", OUT, "rows", len(ITEMS), "first", first, "last", last)


if __name__ == "__main__":
    main()
