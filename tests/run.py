#!/usr/bin/env python3
"""Check index.html in a hidden Chrome window.

    python3 tests/run.py

Needs only Python 3 and Google Chrome (or Chromium). Set CHROME=/path/to/chrome if it is not found.
"""
import html, json, os, pathlib, re, shutil, subprocess, sys, tempfile, time

HERE = pathlib.Path(__file__).resolve().parent
END = "}</script></body></html>"  # the page's script ends here; the checks go in just before it


def find_chrome():
    names = [os.environ.get("CHROME"), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
             r"C:\Program Files\Google\Chrome\Application\chrome.exe",
             shutil.which("google-chrome"), shutil.which("chromium"), shutil.which("chromium-browser")]
    return next((n for n in names if n and os.path.exists(n)), None)


def main():
    chrome = find_chrome()
    if not chrome:
        sys.exit("Chrome was not found. Set CHROME=/path/to/chrome and try again.")
    page = (HERE.parent / "index.html").read_text(encoding="utf-8")
    if page.count(END) != 1:
        sys.exit("index.html must end with " + END)
    checks = (HERE / "checks.js").read_text(encoding="utf-8")
    page = page.replace(END, 'window.addEventListener("load",()=>{\n' + checks + "\n})" + END)

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as tmp:
        test, out, log = (pathlib.Path(tmp) / n for n in ("test.html", "out.html", "log.txt"))
        test.write_text(page, encoding="utf-8")
        with open(out, "wb") as o, open(log, "wb") as l:
            run = subprocess.Popen([chrome, "--headless=new", f"--user-data-dir={tmp}/profile", "--no-first-run", "--enable-logging=stderr",
                                    "--timeout=80000", "--dump-dom", test.as_uri()], stdout=o, stderr=l)
            # Chrome sometimes stays open after it has printed the page, so stop it ourselves.
            stop = time.time() + 90
            while time.time() < stop and run.poll() is None and b"</html>" not in out.read_bytes():
                time.sleep(.3)
            run.terminate()
            run.wait(10)
        found = re.search(r'<pre id="results">(.*?)</pre>', out.read_text(encoding="utf-8", errors="replace"), re.S)
        errors = re.findall(r'CONSOLE.*?"(.*?)", source', log.read_text(encoding="utf-8", errors="replace"))
    if not found:
        sys.exit("The checks did not finish.\n" + "\n".join(errors[:5]))

    results = json.loads(html.unescape(found[1]))
    for r in results:
        print(("FAIL  " if r["problems"] else "ok    ") + r["name"] + (f"  ({r['note']})" if r["note"] else ""))
        for p in r["problems"]:
            print("        " + p)
    failed = sum(bool(r["problems"]) for r in results)
    print(f"\n{len(results) - failed} of {len(results)} checks passed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
