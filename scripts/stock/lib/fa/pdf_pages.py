"""
PDF pages -> PNG, for checking a report by eye (Read the PNGs). Quartz (CGPDFDocument) through PyObjC in the
video-factory venv — no Xcode tools needed (`swift` is NOT installed on this Mac and asking for it pops the Command
Line Tools installer on screen).

  ../video-factory/.venv/bin/python scripts/stock/lib/fa/pdf_pages.py <file.pdf> <out-prefix> [scale=1.4]
  -> <out-prefix>-1.png, <out-prefix>-2.png, ...
"""
import sys, Quartz
from CoreFoundation import CFURLCreateFromFileSystemRepresentation
src, prefix = sys.argv[1], sys.argv[2]
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 1.4
url = CFURLCreateFromFileSystemRepresentation(None, src.encode(), len(src.encode()), False)
doc = Quartz.CGPDFDocumentCreateWithURL(url)
n = Quartz.CGPDFDocumentGetNumberOfPages(doc)
cs = Quartz.CGColorSpaceCreateDeviceRGB()
for i in range(1, n + 1):
    page = Quartz.CGPDFDocumentGetPage(doc, i)
    box = Quartz.CGPDFPageGetBoxRect(page, Quartz.kCGPDFMediaBox)
    w, h = int(box.size.width * scale), int(box.size.height * scale)
    ctx = Quartz.CGBitmapContextCreate(None, w, h, 8, 0, cs, Quartz.kCGImageAlphaPremultipliedLast)
    Quartz.CGContextSetRGBFillColor(ctx, 1, 1, 1, 1)
    Quartz.CGContextFillRect(ctx, Quartz.CGRectMake(0, 0, w, h))
    Quartz.CGContextScaleCTM(ctx, scale, scale)
    Quartz.CGContextDrawPDFPage(ctx, page)
    img = Quartz.CGBitmapContextCreateImage(ctx)
    out = f"{prefix}-{i}.png"
    ourl = CFURLCreateFromFileSystemRepresentation(None, out.encode(), len(out.encode()), False)
    dest = Quartz.CGImageDestinationCreateWithURL(ourl, "public.png", 1, None)
    Quartz.CGImageDestinationAddImage(dest, img, None)
    Quartz.CGImageDestinationFinalize(dest)
print("pages", n)
