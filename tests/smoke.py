"""Runs the tools in a real browser and checks the downloaded files. See README for setup."""
import functools, http.server, io, os, pathlib, tempfile, threading, urllib.request
import pymupdf
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
FX = pathlib.Path(tempfile.mkdtemp())


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def make_files():
    doc = pymupdf.open()
    for i in range(3):
        doc.new_page(width=595, height=842).insert_text((72, 100), f"Page {i + 1}", fontsize=24)
    doc.save(FX / "text.pdf")
    doc.save(FX / "locked.pdf", encryption=pymupdf.PDF_ENCRYPT_AES_256, owner_pw="o", user_pw="u")
    noise = Image.effect_noise((620, 877), 60).convert("RGB").resize((1240, 1754))
    buf = io.BytesIO()
    noise.save(buf, "JPEG", quality=95)
    doc = pymupdf.open()
    for _ in range(3):
        page = doc.new_page(width=595, height=842)
        page.insert_image(page.rect, stream=buf.getvalue(), xref=0)
    doc.save(FX / "scan.pdf")
    photo = Image.new("RGB", (1200, 800), "white")
    ImageDraw.Draw(photo).ellipse((400, 200, 800, 600), fill="black")
    photo.save(FX / "photo.webp")
    exif = Image.Exif()
    exif[0x0112] = 6  # the camera was held sideways
    photo.save(FX / "photo.jpg", quality=95, exif=exif)
    noise.save(FX / "noisy.jpg", quality=95)
    # A signature photographed on grey paper with a shadow across it.
    sign = Image.linear_gradient("L").rotate(90).resize((1600, 900)).point(lambda v: 110 + v * 110 // 255).convert("RGB")
    ImageDraw.Draw(sign).line([(500, 500), (650, 350), (760, 560), (900, 380), (1100, 480)], fill=(25, 25, 60), width=14)
    sign.save(FX / "my_sign.jpg", quality=90)
    urllib.request.urlretrieve("https://raw.githubusercontent.com/strukturag/libheif/master/examples/example.heic", FX / "a.heic")


def main():
    make_files()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        page = browser.new_page()
        page.route("**/ambient.js*", lambda r: r.abort())  # decoration only, and slow without a GPU
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))

        def run(tool, files, fields=None):
            """Returns the downloads (as bytes) and the status line."""
            page.goto(url + "?tool=" + tool)
            page.wait_for_selector(".process", state="attached")
            page.set_input_files("#file", [FX / f for f in files.split()])
            for key, value in (fields or {}).items():
                tag = page.eval_on_selector("#" + key, "e => e.tagName")
                (page.select_option if tag == "SELECT" else page.fill)("#" + key, value)
            got = []
            keep = lambda d: got.append(d)
            page.on("download", keep)
            page.eval_on_selector(".process", "e => e.click()")
            page.wait_for_function("!document.querySelector('.process').disabled", timeout=120000)
            page.wait_for_timeout(300)
            page.remove_listener("download", keep)
            return [pathlib.Path(d.path()).read_bytes() for d in got], page.inner_text("#fileline")

        def pdf(result):
            assert len(result[0]) == 1, result[1]
            return pymupdf.open("pdf", result[0][0])

        def jpg(result):
            assert len(result[0]) == 1, result[1]
            return Image.open(io.BytesIO(result[0][0]))

        # Compress: meets the target, keeps page size, never hands back a bigger file.
        for kb in (900, 300):
            result = run("compress", "scan.pdf", {"targetKb": str(kb)})
            out = pdf(result)
            assert len(result[0][0]) <= kb * 1000, result[1]
            assert len(out) == 3 and tuple(out[0].rect)[2:] == (595, 842), out[0].rect
            print(" ", kb, "KB target:", result[1])
        result = run("compress", "scan.pdf", {"targetKb": "5"})
        assert not result[0] and "cannot reach" in result[1], result[1]
        result = run("compress", "text.pdf")
        assert not result[0] and "already smaller" in result[1], result[1]
        assert len(pdf(run("compress", "scan.pdf"))) == 3

        # Organize: order, rotation, and no lost pages.
        out = pdf(run("organize", "text.pdf", {"order": "3", "rotateBy": "90", "rotatePages": "1"}))
        assert [p.get_text().strip() for p in out] == ["Page 3", "Page 1", "Page 2"]
        assert [p.rotation for p in out] == [0, 90, 0]
        assert not run("organize", "text.pdf", {"order": "9"})[0]

        # Photo: exact size, under the limit, circle stays a circle.
        for fit in ("center", "top", "whole"):
            photo = jpg(run("photo-resize", "photo.jpg", {"photoFit": fit}))
            assert photo.size == (413, 531)
            x0, y0, x1, y1 = photo.convert("L").point(lambda v: 255 * (v < 128)).getbbox()
            assert abs((x1 - x0) - (y1 - y0)) <= 2, (fit, x0, y0, x1, y1)
        result = run("photo-resize", "noisy.jpg", {"maxKb": "30"})
        assert jpg(result).size == (413, 531) and len(result[0][0]) <= 30000, result[1]
        result = run("photo-resize", "noisy.jpg", {"maxKb": "1"})
        assert not result[0] and "at least" in result[1], result[1]

        # Every form preset lands on its own pixel size and KB range.
        page.goto(url)
        page.wait_for_function("window.SHOSHIN_FORMS")
        for form in page.evaluate("SHOSHIN_FORMS"):
            assert form["source"].startswith("https://") and form["checked"], form["id"]
            for spec in form["files"]:
                if spec["kind"] == "pdf":
                    continue
                key = form["id"] + "/" + spec["id"]
                source = "noisy.jpg" if spec["kind"] == "photo" else "my_sign.jpg"
                result = run("photo-resize", source, {"preset": key})
                image = jpg(result)
                assert list(image.size) == spec["px"], key
                assert spec["min"] * 1024 <= len(result[0][0]) <= spec["max"] * 1000, (key, len(result[0][0]))
                if spec["kind"] != "photo":
                    grey = image.convert("L")
                    assert grey.getpixel((2, 2)) > 245 and grey.getextrema()[0] < 110, (key, "background not cleaned")
        assert "Official notice" in page.inner_text("#presetNote")
        strip = jpg(run("photo-resize", "noisy.jpg", {"stripName": "Daksh", "stripDate": "2026-12-19"}))
        assert strip.size == (413, 531) and strip.convert("L").getpixel((3, 525)) > 245

        # Image formats.
        assert jpg(run("heic-to-jpg", "a.heic")).format == "JPEG"
        out = pdf(run("images-to-pdf", "photo.webp photo.jpg a.heic"))
        assert len(out) == 3 and out[1].rect.height > out[1].rect.width, "camera rotation ignored"

        # Earlier tools still work.
        assert len(pdf(run("merge", "text.pdf scan.pdf"))) == 6
        assert not run("merge", "text.pdf")[0]
        assert [p.get_text().strip() for p in pdf(run("split", "text.pdf", {"range": "3, 1"}))] == ["Page 1", "Page 3"]
        assert len(pdf(run("remove", "text.pdf", {"range": "2"}))) == 2
        assert tuple(pdf(run("redact", "text.pdf"))[0].rect)[2:] == (595, 842)
        assert "Daksh" in pdf(run("signature", "text.pdf", {"signature": "Daksh"}))[0].get_text()
        assert pdf(run("signature", "text.pdf", {"signature": "दक्ष"}))[0].get_images()
        assert len(run("pdf-to-images", "text.pdf")[0]) == 3
        run("compare", "text.pdf text.pdf")
        assert "matches" in page.input_value("#textout")
        assert "password-protected" in run("split", "locked.pdf", {"range": "1"})[1]
        assert "needs a PDF" in run("split", "photo.webp")[1]

        # Edit text.
        page.goto(url + "?tool=edit-text")
        page.set_input_files("#file", FX / "text.pdf")
        page.wait_for_selector(".pdf-text-choice", state="attached")
        page.eval_on_selector(".pdf-text-choice", "e => e.click()")
        page.fill("#textReplacement", "Changed")
        with page.expect_download() as download:
            page.eval_on_selector(".process", "e => e.click()")
        assert len(pymupdf.open("pdf", pathlib.Path(download.value.path()).read_bytes())) == 3

        # A file chosen before the tool is carried into the tool.
        page.goto(url)
        page.wait_for_selector(".tool", state="attached")
        page.set_input_files("#file", FX / "text.pdf")
        assert "choose a tool" in page.inner_text("#fileline")
        page.eval_on_selector(".tool[data-name='Compress PDF']", "e => e.click()")
        assert page.inner_text("#fileline").startswith("text.pdf")
        assert page.locator(".process").count() == 1
        page.goto(url + "?tool=ocr")
        page.wait_for_selector(".process", state="attached")
        assert page.locator("#textout").count() == 1

        assert not errors, errors
        browser.close()
    print("All checks passed.")


if __name__ == "__main__":
    main()
