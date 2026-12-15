"""Read a short timetable on the local host. All data passes through pipes."""
import ctypes as c
import ctypes.util
import json
import os
import re
import shutil
import subprocess
import sys

try:
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (1_200_000_000, 1_200_000_000))
    resource.setrlimit(resource.RLIMIT_CPU, (35, 36))
except (ImportError, ValueError, OSError):
    pass

def run(args, data):
    return subprocess.run(args, input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          timeout=12, check=True).stdout

def images(data):
    if data.startswith(b'%PDF-'):
        info = run(['pdfinfo', '-'], data)
        count = int(re.search(rb'Pages:\s+(\d+)', info)[1])
        if count > 4:
            raise ValueError('Choose at most four scanned pages.')
        for n in range(1, count+1):
            yield run(['pdftoppm', '-f', str(n), '-l', str(n), '-scale-to', '2400',
                       '-singlefile', '-png', '-'], data)
    elif data.startswith((b'\x89PNG\r\n\x1a\n', b'\xff\xd8\xff')):
        yield data
    else:
        raise ValueError('Use a PDF, JPG or PNG file.')

def read_library(image):
    # Some Linux installations include the engine and language data without the executable.
    def library(*names):
        for name in names:
            path = c.util.find_library(name)
            if path:
                return c.CDLL(path)
        raise FileNotFoundError()
    tess, pix = library('tesseract'), library('leptonica', 'lept')
    ptr, integer = c.c_void_p, c.c_int
    def bind(lib, name, result, *args):
        f = getattr(lib, name)
        f.argtypes, f.restype = args, result
        return f
    api = bind(tess, 'TessBaseAPICreate', ptr)()
    img = ptr(bind(pix, 'pixReadMem', ptr, c.c_char_p, c.c_size_t)(image, len(image)))
    try:
        if not img or not api:
            raise ValueError('Could not open the image.')
        if bind(tess, 'TessBaseAPIInit3', integer, ptr, c.c_char_p, c.c_char_p)(api, None, b'eng'):
            raise FileNotFoundError()
        bind(tess, 'TessBaseAPISetPageSegMode', None, ptr, integer)(api, 11)
        bind(tess, 'TessBaseAPISetImage2', None, ptr, ptr)(api, img)
        address = bind(tess, 'TessBaseAPIGetTsvText', ptr, ptr, integer)(api, 0)
        if not address:
            return b''
        result = c.string_at(address)
        bind(tess, 'TessDeleteText', None, ptr)(address)
        return result
    finally:
        bind(tess, 'TessBaseAPIDelete', None, ptr)(api)
        bind(pix, 'pixDestroy', None, c.POINTER(ptr))(c.byref(img))

def words(image):
    if shutil.which('tesseract'):
        data = run(['tesseract', 'stdin', 'stdout', '-l', 'eng', '--psm', '11', 'tsv'], image)
    else:
        data = read_library(image)
    items = []
    for line in data.decode(errors='replace').splitlines():
        cols = line.split('\t', 11)
        if len(cols) != 12 or cols[0] != '5' or not cols[11].strip():
            continue
        x, y, w, h = map(int, cols[6:10])
        items.append(dict(x=x/5, y=-(y+h/2)/5, w=w/5, s=cols[11].strip()[:180]))
        if len(items)>4000:
            raise ValueError('Use a shorter timetable.')
    return items

try:
    os.environ.update(LC_ALL='C', OMP_THREAD_LIMIT='1')
    print(json.dumps(dict(pages=[words(image) for image in images(sys.stdin.buffer.read(12582913))])))
except (FileNotFoundError, OSError, AttributeError):
    print(json.dumps(dict(error='Install Tesseract with English data and Poppler on this laptop, or paste the timetable text.')))
except ValueError as exc:
    print(json.dumps(dict(error=str(exc)[:140])))
except Exception:
    print(json.dumps(dict(error='Could not read the scan. Check that it is unlocked and try one page.')))
