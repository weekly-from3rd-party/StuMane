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
    ("基板（JLCPCB）", "基板 5枚＋部品実装 2枚（ダイオード＋委託ソケット）", "Auto-KDK の Generate で出るデータで発注。左右で2枚", 1, None, 42,
     "JLCPCB", "目安", "Auto-KDK tips/price.md の見積サンプル: PCBA(2枚) 40%分割 39 USD / 60%分割 44 USD。53キーなので中間"),
    ("ソケット（JLCPCB へ委託）", "Kailh Choc ホットスワップソケット（日本で購入）", "Choc V2 用（CPG135001S30 相当）。53個＋JLCPCB の消耗分の予備 → 70個", 70, 46, None,
     "DigiKey（Adafruit 5118、10個入り）等", "検索", "DigiKey Japan: Adafruit 5118（Choc 用ソケット 10個入り）税込約457円 → 1個あたり約46円。JLCPCB では全品が購入不可（生産終了表示）なので日本で買って送る"),
    ("ソケット（JLCPCB へ委託）", "委託の手数料（Import Handling Service Fee）", "申告額の 2%、1回の発送につき最低 10 USD", 1, None, 10,
     "JLCPCB", "要確認", "委託ガイド（2026-09-09 更新）では 2%・最低 10 USD。一方、委託部品の規約には「海外委託は部品50種類まで 85 USD」とあり食い違う。発注前に JLCPCB のチャットで確認"),
    ("ソケット（JLCPCB へ委託）", "バラ部品の手作業料", "テープに入っていない部品: 1個 0.142 USD＋ピン1本 0.017 USD（2ピン）", 53, None, 0.176,
     "JLCPCB", "確認済", "委託部品の規約 Additional Charges: Standard Fee 0.142 USD/個、Manual Service Fee 0.017 USD/ピン（5ピン以下）"),
    ("ソケット（JLCPCB へ委託）", "輸入関税・VAT の保証金（PCBA で使った後に返金）", "（申告額＋関税）× 13%。関税率は JLCPCB が審査後に提示", 1, None, 3,
     "JLCPCB", "目安", "委託ガイド: 保証金は返金される。申告額 約20 USD × 13% ≒ 3 USD（関税率は未定）"),
    ("ソケット（JLCPCB へ委託）", "JLCPCB 香港倉庫への送料（追跡番号つき）", "発送前に JLCPCB の承認が必要。国際郵便など", 1, 1500, None,
     "日本郵便など", "目安", "追跡番号の登録が必須。小さな封筒の国際郵便を想定した目安"),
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
        ("2026-11-27 に jlcpcb.com の部品ページ・部品検索・委託ガイド・委託規約を読んで確認した内容。", False),
        ("", False),
        ("方針: Choc V2 用ソケットは JLCPCB に実装してもらう（ユーザー決定）。", True),
        ("", False),
        ("■ JLCPCB では Choc 用ソケットを買えない", True),
        ("・C5333465（Kailh CPG135001S30）: 在庫 0、購入不可「This product is no longer manufactured.」、取り寄せ可能数 0。", False),
        ("・部品検索「CPG1350」「PG1350」「low profile socket」で出る Choc 用・ロープロ用ソケットも全て同じく購入不可。", False),
        ("→ 日本で買ったソケットを JLCPCB に送る（海外からの部品委託）。Auto-KDK README の「事前送付が必要」と同じ結論。", False),
        ("", False),
        ("■ 委託の手順（委託ガイド Overseas Component Consignment User Guide より）", True),
        ("1. JLCPCB で委託の登録をする。発送元は「Outside Mainland China」を選ぶ（間違えると受け取り拒否・費用は自己負担）。", False),
        ("2. 画面に出る梱包方法に従って梱包する。送り先は JLCPCB の香港倉庫（画面に表示される住所）。", False),
        ("3. 運送会社・追跡番号・連絡先、部品の販売単価・メーカー・品名・用途・原産国・1個の重さ・HS コードを入力する。", False),
        ("   販売単価の裏付けとして購入記録（領収書など）が必要。部品売買契約への同意が必要。", False),
        ("4. JLCPCB が 2 営業日以内に価格を審査 → 承認されたら保証金と手数料を払う → 支払い後に発送する（承認前に送ると返送されることがある）。", False),
        ("5. 香港倉庫で数を確認 → 入庫。保管は 3 年まで無料。3 年以内に PCBA で使わないと放棄扱い。", False),
        ("", False),
        ("■ 費用", True),
        ("・手数料: 申告額の 2%、1 回の発送につき最低 10 USD（委託ガイド）。", False),
        ("・保証金: 輸入関税＋（申告額＋関税）× 13% の VAT。PCBA で使った後に返金。", False),
        ("・バラ部品（テープに入っていない部品）: 1 個 0.142 USD＋ピン 1 本 0.017 USD（委託規約）。", False),
        ("・食い違い: 委託規約には「海外委託は部品 50 種類まで 85 USD（70＋15）」ともある。どちらが今の料金か JLCPCB のチャットで確認する。", False),
        ("・取り出し（返送）を頼むと部品代の 30%、最低 30 USD。", False),
        ("", False),
        ("■ 注意", True),
        ("・部品ごとに消耗分の予備を多めに送る（足りないと全数を組めない場合がある）。53 個に対して 70 個を想定。", False),
        ("・委託部品は JLCPCB で品質・動作の検査をしない。", False),
        ("・同じ部品番号は、委託品と JLCPCB 在庫品を混ぜて使えない。", False),
        ("・電池は委託できない（受け付けない部品に電池が明記されている）。", False),
        ("", False),
        ("■ 発注前に確認すること", True),
        ("・Auto-KDK の Switch Type が Choc V2(19mm) になっているか。コントローラが「無線版」か。", False),
        ("・BOM（部品表）のソケットを「委託部品」に割り当て、ダイオード（1N4148W）は JLCPCB 在庫品のまま。", False),
        ("・部品の向き（CPL）: JLCPCB の確認画面でソケットとダイオードの向きを目で確認する。", False),
        ("・送料の安い便（OCS 等）を選ぶ。基板とケースは別々に届く。", False),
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
        ("JLCPCB 部品 C5333465（Kailh CPG135001S30、購入不可）", "https://jlcpcb.com/partdetail/Kailh-CPG135001S30/C5333465"),
        ("DigiKey Japan Adafruit 5118（Choc 用ソケット 10個入り）", "https://www.digikey.jp/en/products/detail/adafruit-industries-llc/5118/14671678"),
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
