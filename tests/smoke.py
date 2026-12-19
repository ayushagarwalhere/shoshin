"""Runs the tools in a real browser and checks the downloaded files. See README for setup."""
import functools, http.server, io, os, pathlib, tempfile, threading, urllib.request, zipfile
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
    for name, method in (("locked", pymupdf.PDF_ENCRYPT_AES_256), ("aes128", pymupdf.PDF_ENCRYPT_AES_128), ("rc4", pymupdf.PDF_ENCRYPT_RC4_128)):
        doc.save(FX / f"{name}.pdf", encryption=method, owner_pw="owner", user_pw="DAKS2007")
    doc.save(FX / "restricted.pdf", encryption=pymupdf.PDF_ENCRYPT_AES_128, owner_pw="owner", user_pw="", permissions=0)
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
    # A tilted page on a dark desk, darker towards one side. The page has a black bar near its top.
    desk = Image.new("RGB", (1500, 2000), (60, 45, 40))
    ImageDraw.Draw(desk).polygon([(260, 220), (1250, 330), (1180, 1760), (180, 1640)], fill=(235, 232, 225))
    ImageDraw.Draw(desk).polygon([(400, 420), (1100, 498), (1096, 560), (396, 482)], fill=(20, 20, 20))
    shade = Image.linear_gradient("L").rotate(90).resize(desk.size).point(lambda v: 130 + v * 125 // 255)
    Image.composite(desk, Image.new("RGB", desk.size), shade).save(FX / "page.jpg", quality=92)
    noise.save(FX / "class 10 marksheet.png")
    urllib.request.urlretrieve("https://raw.githubusercontent.com/strukturag/libheif/master/examples/example.heic", FX / "a.heic")


def main():
    make_files()
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        page = browser.new_context(service_workers="block").new_page()
        page.route("**/ambient.js*", lambda r: r.abort())  # decoration only, and slow without a GPU
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))

        def run(tool, files, fields=None, wait=None):
            """Returns the downloads (as bytes) and the status line."""
            page.goto(url + "?tool=" + tool)
            page.wait_for_selector(".process", state="attached")
            page.set_input_files("#file", [FX / f.replace("|", " ") for f in files.split()])
            if wait:
                page.wait_for_selector(wait, state="attached")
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

        # Scan: finds the tilted page, straightens it and lifts the shadow.
        result = run("scan", "page.jpg", {"targetKb": "200"}, wait="#fileline:has-text('ready')")
        assert "edges found" in page.inner_text(".sign-help"), page.inner_text(".sign-help")
        out = pdf(result)
        assert len(out) == 1 and [round(v) for v in out[0].rect][2:] == [595, 842] and len(result[0][0]) <= 200000
        pix = out[0].get_pixmap()
        for x, y in ((20, 300), (575, 300), (20, 820), (575, 820), (300, 600)):
            assert min(pix.pixel(x, y)) > 225, ("desk or shadow left in scan", x, y, pix.pixel(x, y))
        assert max(pix.pixel(300, 130)) < 90, ("text lost", pix.pixel(300, 130))
        assert len(pdf(run("scan", "page.jpg photo.jpg", {"scanClean": "mono"}, wait="#fileline:has-text('2 photos ready')"))) == 2

        # Form Pack: fixes files, names them, and says what is missing.
        def pack(files, form):
            data, status = run("form-pack", files, {"packForm": form})
            report = page.inner_text("#packReport")
            assert len(data) == 1, (status, report)
            archive = zipfile.ZipFile(io.BytesIO(data[0]))
            assert archive.testzip() is None
            return archive, status, report

        archive, status, report = pack("photo.webp my_sign.jpg page.jpg", "neet")
        assert {"photo.jpg", "signature.jpg", "checklist.txt"} == set(archive.namelist()), archive.namelist()
        assert "FAIL page.jpg" in report and "FAIL Address proof: no file added" in report and "need attention" in status, report
        assert 10240 <= len(archive.read("signature.jpg")) <= 100000
        archive, status, report = pack("photo.webp my_sign.jpg", "upsc")
        assert status.startswith("Done."), (status, report)
        print(report)
        archive, status, report = pack("class|10|marksheet.png text.pdf", "neet")
        assert 51200 <= len(archive.read("class-10-marksheet.pdf")) <= 300000, report
        assert len(pymupdf.open("pdf", archive.read("class-10-marksheet.pdf"))) == 1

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

        # Unlock: works with the right password for each common lock, and never without it.
        for name in ("locked", "aes128", "rc4"):
            out = pdf(run("unlock", name + ".pdf", {"pdfPassword": "DAKS2007"}))
            assert not out.needs_pass and [p.get_text().strip() for p in out] == ["Page 1", "Page 2", "Page 3"], name
            result = run("unlock", name + ".pdf", {"pdfPassword": "daks2007"})
            assert not result[0] and "did not open" in result[1], (name, result[1])
            result = run("unlock", name + ".pdf")
            assert not result[0] and "Enter the password" in result[1], (name, result[1])
        assert not run("unlock", "restricted.pdf")[0]
        assert not run("unlock", "restricted.pdf", {"pdfPassword": "wrong"})[0]
        assert "not locked" in run("unlock", "text.pdf", {"pdfPassword": "x"})[1]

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

        # OCR, with every file served from this site.
        outside = []
        page.on("request", lambda q: outside.append(q.url) if q.url.startswith("http") and not q.url.startswith(url) else None)
        run("ocr", "text.pdf")
        assert "Page 2" in page.input_value("#textout").replace("--- Page 2 ---", ""), page.input_value("#textout")
        assert not outside, outside

        # Offline: after one visit the tools work with the network off.
        context = browser.new_context()
        page = context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.evaluate("navigator.serviceWorker.ready")
        page.wait_for_function("caches.open('shoshin-v2').then(c => c.match('/vendor/heic-to-1.6.7/heic-to.js')).then(Boolean)")
        context.set_offline(True)
        server.shutdown()
        server.server_close()
        assert len(pdf(run("merge", "text.pdf scan.pdf"))) == 6
        assert len(run("pdf-to-images", "text.pdf")[0]) == 3
        assert jpg(run("heic-to-jpg", "a.heic")).format == "JPEG"
        assert run("form-pack", "photo.webp my_sign.jpg", {"packForm": "upsc"})[1].startswith("Done.")

        assert not errors, errors
        browser.close()
    print("All checks passed.")


if __name__ == "__main__":
    main()
