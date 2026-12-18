import ctypes
import os
import re
from urllib.parse import urlsplit

from yt_dlp import YoutubeDL
from yt_dlp.extractor.youtube.jsc._builtin.ejs import EJSBaseJCP
from yt_dlp.extractor.youtube.jsc.provider import register_provider, JsChallengeProviderError

LIMIT = 30 * 1024 * 1024


@register_provider
class PeelJCP(EJSBaseJCP):
    PROVIDER_NAME = 'Peel'
    JS_RUNTIME_NAME = 'quickjs'

    def is_available(self):
        return self._available

    def _run_js_runtime(self, stdin):
        engine = ctypes.CDLL(os.path.join(self.ie.get_param('peel_libs'), 'libpeeljs.so'))
        engine.solve.argtypes = [ctypes.c_char_p, ctypes.c_char_p, ctypes.c_size_t]
        # We don't cache the multi-megabyte preprocessed player. Only return solutions.
        stdin = stdin.replace('"output_preprocessed": true', '"output_preprocessed": false')
        output = ctypes.create_string_buffer(64 * 1024)
        script = 'var console = {log: x => x};\n' + stdin
        if not engine.solve(script.encode(), output, len(output)):
            raise JsChallengeProviderError('Could not read this player')
        return output.value.decode()


def download(video_id, path, libs, cancelled):
    if not re.fullmatch(r'[a-zA-Z0-9_-]{11}', video_id):
        raise ValueError('Invalid video')

    def check_progress(status):
        if cancelled.get() or status.get('downloaded_bytes', 0) > LIMIT:
            raise ValueError('Download stopped')

    options = {
        'peel_libs': libs, 'quiet': True, 'no_warnings': True, 'cachedir': False,
        'noplaylist': True, 'socket_timeout': 12, 'extractor_retries': 1,
        'nopart': True, 'continuedl': False, 'overwrites': True, 'retries': 1,
        'max_filesize': LIMIT, 'progress_hooks': [check_progress], 'noprogress': True,
        'js_runtimes': {}, 'allowed_extractors': ['youtube'],
        'format': 'bestaudio[ext=m4a][protocol=https][abr<=160]/bestaudio[ext=webm][protocol=https][abr<=160]',
    }
    with YoutubeDL(options) as ydl:
        info = ydl.extract_info('https://www.youtube.com/watch?v=' + video_id, download=False)
        url = urlsplit(info['url'])
        if (info['id'] != video_id or info.get('is_live') or not 0 < (info.get('duration') or 0) <= 1200
                or (info.get('filesize') or 0) > LIMIT or url.scheme != 'https'
                or not (url.hostname or '').endswith('.googlevideo.com') or cancelled.get()):
            raise ValueError('Unsupported video')
        success, _ = ydl.dl(path, info)
        if not success or not 0 < os.path.getsize(path) <= LIMIT or cancelled.get():
            raise ValueError('Incomplete audio')
        return (info['ext'], info.get('track') or info['title'], info.get('artist') or info.get('uploader') or '')
