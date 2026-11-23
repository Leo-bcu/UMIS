from __future__ import annotations

import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, "/Users/leo/.codex/skills/software-copyright-materials/scripts")

import build_docx_from_md as backend
from officecli_backend import OfficeCli, json_data, structural_error_count, issue_count


ROOT = Path(__file__).resolve().parents[1]
DRAFT = ROOT / "草稿"
FINAL = ROOT / "正式资料"
QA = FINAL / "校验"
NAME = "UMIS煤矿安全监测与巡检可视化软件"
VERSION = "V1.0"


def query(cli: OfficeCli, path: Path, selector: str) -> list[dict]:
    results = json_data(cli._run(["query", str(path), selector, "--json"])).get("results", [])
    return [item for item in results if str(item.get("path", "")).startswith("/body/")]


def format_text_document(cli: OfficeCli, path: Path, kind: str) -> None:
    commands = []
    for p in query(cli, path, "p"):
        loc = p["path"]
        text = str(p.get("text") or "")
        style = str(p.get("style") or "")
        props = {
            "font": "SimSun", "font.ea": "SimSun", "font.hAnsi": "Times New Roman",
            "color": "#000000", "size": "10.5pt", "lineSpacing": "18pt",
            "lineRule": "exact", "snapToGrid": "false", "spaceBefore": "0pt",
            "spaceAfter": "4pt", "widowControl": "true", "firstLineChars": "200",
            "align": "justify", "keepNext": "false",
        }
        if "/tbl[" in loc:
            props.update({"size": "10pt", "lineSpacing": "15pt", "spaceAfter": "2pt",
                          "firstLineChars": "0", "align": "left"})
            if "/tr[1]/" in loc:
                props.update({"bold": "true"})
        elif style == "Heading1":
            props.update({"size": "16pt", "lineSpacing": "23pt", "bold": "true",
                          "firstLineChars": "0", "align": "center", "keepNext": "true",
                          "spaceBefore": "6pt", "spaceAfter": "10pt"})
            if text == "软件著作权登记申报书":
                props.update({"size": "15pt"})
        elif style == "Heading2":
            props.update({"size": "12pt", "lineSpacing": "19pt", "bold": "true",
                          "firstLineChars": "0", "align": "left", "keepNext": "true",
                          "spaceBefore": "9pt", "spaceAfter": "5pt"})
        elif style == "Heading3":
            props.update({"size": "10.5pt", "bold": "true", "firstLineChars": "0",
                          "align": "left", "keepNext": "true", "spaceBefore": "5pt"})
        elif text.startswith(("版本号：", "版本：", "著作权人：")):
            props.update({"align": "center", "firstLineChars": "0"})
        elif text.startswith("【截图预留："):
            props.update({"align": "center", "firstLineChars": "0", "spaceBefore": "5pt",
                          "spaceAfter": "8pt"})
        commands.append({"command": "set", "path": loc, "props": props})

    for table in query(cli, path, "table"):
        loc = table["path"]
        cols = int(table.get("format", {}).get("cols", "2"))
        if cols == 2:
            widths = [2800, 6272]
        elif cols == 3:
            widths = [1500, 2300, 5272] if kind == "application" else [1800, 3200, 4072]
        elif cols == 4:
            widths = [1400, 1600, 2600, 3472]
        else:
            widths = [9072 // cols] * cols
        commands.append({"command": "set", "path": loc, "props": {
            "width": "9072", "align": "center", "layout": "fixed", "padding": "90",
            "border.all": "single;0.5pt;000000", "style": "none"}})
        for row in table.get("children", []):
            rowloc = row["path"]
            commands.append({"command": "set", "path": rowloc, "props": {
                "cantSplit": "true", "header": "true" if rowloc.endswith("/tr[1]") else "false"}})
            for i, width in enumerate(widths, 1):
                commands.append({"command": "set", "path": f"{rowloc}/tc[{i}]", "props": {
                    "width": str(width), "fill": "#FFFFFF", "color": "#000000",
                    "font": "SimSun", "size": "10pt", "valign": "center"}})
    cli.run_batch(path, commands)
    backend.normalize_docx_theme_fonts(cli, path)


def check_file(cli: OfficeCli, path: Path, *, code: bool = False) -> dict:
    validation = cli.validate(path)
    if structural_error_count(validation):
        raise RuntimeError(f"OpenXML validation failed: {path.name}")
    theme = backend.verify_docx_theme_fonts(cli, path)
    paras = query(cli, path, "p")
    content = "\n".join(str(p.get("text") or "") for p in paras)
    colors = set()
    for p in paras:
        for node in [p, *p.get("children", [])]:
            f = node.get("format", {})
            color = f.get("color", f.get("effective.color"))
            if color:
                colors.add(color)
    invalid_colors = colors - {"#000000", "000000", "auto"}
    if invalid_colors:
        raise RuntimeError(f"Unexpected text colors: {invalid_colors}")
    issues = cli.issues(path)
    stats = cli.stats(path, native_page_count=code)
    native_pages = json_data(stats).get("pages") if code else None
    if code and not json_data(stats):
        stats = cli.stats(path)
    result = {
        "file": path.name, "bytes": path.stat().st_size, "structural_errors": 0,
        "theme_fonts": theme, "text_colors": sorted(colors), "paragraphs_read": len(paras),
        "format_issue_count": issue_count(issues), "stats": json_data(stats),
        "visible_screenshot_placeholders": content.count("【截图预留："),
        "native_pages": native_pages,
    }
    (QA / f"{path.stem}-结构校验.json").write_text(json.dumps(validation, ensure_ascii=False, indent=2) + "\n")
    (QA / f"{path.stem}-格式检查.json").write_text(json.dumps(issues, ensure_ascii=False, indent=2) + "\n")
    (QA / f"{path.stem}-核验.json").write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    if not code:
        for token in ("V1.0", "李开宇", "周扬", "韩飞腾"):
            if token not in content:
                raise RuntimeError(f"Missing expected identity/version: {token}")
    return result


def main() -> None:
    FINAL.mkdir(parents=True, exist_ok=True)
    QA.mkdir(parents=True, exist_ok=True)
    cli = OfficeCli()
    outputs = []
    results = []
    for md, suffix, kind in [("申报书.md", "软著申报书", "application"), ("操作手册.md", "操作手册", "manual")]:
        path = FINAL / f"{NAME}_{suffix}.docx"
        print("生成", path.name, flush=True)
        backend.build_manual_docx(cli, DRAFT / md, path, DRAFT, NAME, VERSION, [])
        format_text_document(cli, path, kind)
        result = check_file(cli, path)
        if kind == "manual" and result["visible_screenshot_placeholders"] != 16:
            raise RuntimeError("Expected 16 visible screenshot placeholders")
        outputs.append(path)
        results.append(result)
        print("已校验", path.name, "OpenXML错误0", flush=True)

    for md, label in [("代码-前30页.md", "前30页"), ("代码-后30页.md", "后30页")]:
        path = FINAL / f"{NAME}-代码({label}).docx"
        print("生成", path.name, flush=True)
        backend.build_code_docx(cli, DRAFT / md, path, NAME, VERSION)
        commands = [{"command": "set", "path": p["path"], "props": {"snapToGrid": "false"}}
                    for p in query(cli, path, "p")]
        cli.run_batch(path, commands)
        result = check_file(cli, path, code=True)
        if result["paragraphs_read"] != 1650:
            raise RuntimeError(f"Expected 1650 code paragraphs: {path.name}")
        result["estimated_material_pages"] = 30
        result["native_page_count_verified"] = result["native_pages"] is not None
        outputs.append(path)
        results.append(result)
        print("已校验", path.name, "1650个代码段落", flush=True)

    backend.write_application_txt(DRAFT, FINAL)
    (QA / "Word生成核验汇总.json").write_text(json.dumps({"officecli_version": cli.version, "outputs": results}, ensure_ascii=False, indent=2) + "\n")
    lines = ["# Word生成报告", "", "OfficeCLI 1.0.151；自动更新与后台常驻已关闭。", "",
             "用户明确要求直接输出Word，已按该指令生成，不再等待逐项确认。未知登记事实未被标为确认。", "",
             "## 输出文件", ""]
    lines.extend(f"- {p.name}（{p.stat().st_size}字节）" for p in outputs)
    lines += ["", "## 校验", "", "已核对文件非空、名称及V1.0一致、共同著作权人姓名一致、全部正文黑色。所有DOCX的OpenXML结构错误为0。主题字体的六个槽均为宋体与Times New Roman。", "",
              "代码材料来自已选择43个完整真实源码文件，去纯空行并按90显示列确定性折行；前段、后段各连续1650个材料物理行，每行一个Word段落，不插入人工分页符。源文件路径、原始行数与材料范围保留在草稿/代码提取清单中。", "",
              "手册含16个可见截图预留位置。按照直接生成指令保留这些位置，未采集新截图，未将空画面伪造成实际监控图片。", "",
              "## 待填信息和分页说明", "", "真实开发完成日期、发表状态、首次发表日期及身份资料未提供，文档已显式保留待填写。硬件、系统和VS Code为注明来源的参考/建议，不构成历史开发证明。", "",
              "当前macOS环境不能取得Microsoft Word原生页数。代码文件名中的前30页/后30页为选材模式，实际自动分页仍应在Word或WPS中复核。页数核验状态未被伪报为通过。", "",
              "格式提示中的代码首行缩进、连续空格与中英文标点检查不适用于源码排版。原始代码缩进、空格、标点已保持，不按普通中文公文规则合并或改写。", "",
              "源程序量25707行是136个矿山适用及共用文件的完整行数，含共享文件中的未启用分支，不是煤矿专属净行数。独立非矿山场景与第三方库未纳入代码节选。", ""]
    for r in results:
        lines.append(f"- {r['file']}：结构错误0；格式提示{r['format_issue_count']}；正文段落{r['paragraphs_read']}。")
    (FINAL / "生成报告.md").write_text("\n".join(lines) + "\n")
    print("Word文件已全部生成并完成结构与内容核对。", flush=True)


if __name__ == "__main__":
    main()
