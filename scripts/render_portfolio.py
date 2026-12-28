"""Render a supplied portfolio into lossless page images and link coordinates."""

import argparse
import json
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

import pdfplumber
from PIL import Image
from pypdf import PdfReader


ROOT = Path(__file__).resolve().parents[1]
OUTLINES = {
    "vishue": (
        ("cover", "VISHUE", ("service-screen",)),
        ("overview", "프로젝트 개요"),
        ("skin-analysis", "모바일 백본과 학습법", ("training",)),
        ("results", "F2 및 오분류 결과"),
        ("skin-generalization", "초기 등급 예측의 한계"),
        ("skin-report", "모델 번들과 추천 입력"),
        ("recommendation", "고민별 상품 추천"),
        ("review-ratings", "리뷰 수에 따른 별점 보정"),
        ("recommendation-events", "AR 노출과 학습 데이터"),
        ("mlops", "모델 교체 기준"),
        ("ar-control", "직접 조작과 음성 제어"),
        ("nearby-shades", "주변색 탐색"),
        ("ar-commands", "AR 조작 도구"),
        ("ar-follow-up", "화면 조작 평가"),
        ("ar-routing", "음성 응답과 지연 시간"),
    ),
    "changup-on": (
        ("cover", "창업ON"),
        ("overview", "프로젝트 개요"),
        ("architecture", "LangGraph 전체 구조"),
        ("policy", "정책 데이터와 검색"),
        ("nori-tuning", "Nori 튜닝"),
        ("retrievers", "정책 검색기 재평가"),
        ("tax", "세액 계산과 법령 확인"),
        ("cache", "검색과 판정의 재사용"),
        ("latency", "캐시 성능 평가"),
        ("plan", "사업계획서 작성 서비스", ("service-screen",)),
        ("aws", "AWS 배포와 운영 검증"),
        ("references", "회고와 원본 자료"),
    ),
    "duip": (
        ("cover", "Doeep", ("service-screen",)),
        ("overview", "프로젝트 개요"),
        ("labels", "설문 라벨"),
        ("features", "변수와 전처리"),
        ("models", "모델 선택"),
        ("validation", "검증 결과"),
        ("service", "서비스 처리 흐름"),
        ("references", "후속 검증과 프로젝트 근거"),
    ),
}


def page_links(page, layout, ids, outline):
    width, height = float(page.mediabox.width), float(page.mediabox.height)
    links = []
    for annotation in page.get("/Annots", []):
        link = annotation.get_object()
        if link.get("/Subtype") != "/Link":
            continue
        action = link.get("/A", {})
        uri = action.get("/URI")
        destination = action.get("/D", link.get("/Dest"))
        if uri and urlsplit(uri).scheme in ("http", "https"):
            href = uri
        elif isinstance(destination, list):
            href = "#" + outline[ids[destination[0].idnum]][0]
        else:
            raise ValueError(f"Unsupported link action on PDF page {page.page_number + 1}")

        left, bottom, right, top = map(float, link["/Rect"])
        box = (max(0, left), max(0, height - top), min(width, right), min(height, height - bottom))
        x0, y0, x1, y1 = box
        label = " ".join((layout.crop(box).extract_text() or "").split())
        if not label:
            raise ValueError(f"Could not read the link label for {href}")
        links.append({
            "href": href, "label": label,
            "x": round(100 * x0 / width, 4), "y": round(100 * y0 / height, 4),
            "width": round(100 * (x1 - x0) / width, 4),
            "height": round(100 * (y1 - y0) / height, 4),
        })
    return sorted(links, key=lambda link: (link["y"], link["x"]))


def render(slug, source):
    outline = OUTLINES[slug]
    reader = PdfReader(source)
    if len(reader.pages) != len(outline):
        raise ValueError("The PDF page count changed. Update the outline before rendering.")
    if any(page.rotation or tuple(page.cropbox) != tuple(page.mediabox)
           or tuple(page.mediabox.lower_left) != (0, 0) for page in reader.pages):
        raise ValueError("Expected unrotated PDF pages with a shared crop and media box.")
    ids = {page.indirect_reference.idnum: index for index, page in enumerate(reader.pages)}
    target = ROOT / "assets/projects" / slug / "pages"
    manifest = ROOT / "content/portfolios" / f"{slug}.json"
    pages = []
    with tempfile.TemporaryDirectory(prefix="portfolio-pages-") as directory, pdfplumber.open(source) as layout:
        scratch = Path(directory)
        subprocess.run([
            "pdftoppm", "-png", "-scale-to", "2560", str(source.resolve()), str(scratch / "page")
        ], check=True)
        images = sorted(scratch.glob("page-*.png"))
        if len(images) != len(outline):
            raise ValueError("Poppler did not render every PDF page.")
        for index, (image_path, (page_id, title, *aliases)) in enumerate(zip(images, outline)):
            filename = f"{index + 1:02}.webp"
            with Image.open(image_path) as image:
                image.save(scratch / filename, lossless=True, method=6)
                width, height = image.size
            page = layout.pages[index]
            pages.append({
                "id": page_id, "title": title, "aliases": aliases[0] if aliases else [],
                "image": filename, "width": width, "height": height,
                "text": (page.extract_text() or "").strip(),
                "links": page_links(reader.pages[index], page, ids, outline),
            })
        target.mkdir(parents=True, exist_ok=True)
        manifest.parent.mkdir(parents=True, exist_ok=True)
        for page in pages:
            (target / page["image"]).write_bytes((scratch / page["image"]).read_bytes())
        manifest.write_text(json.dumps(pages, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Rendered {len(pages)} pages for {slug}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("slug", choices=OUTLINES)
    parser.add_argument("pdf", type=Path)
    args = parser.parse_args()
    render(args.slug, args.pdf)
