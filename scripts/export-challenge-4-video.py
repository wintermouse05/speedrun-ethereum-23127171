"""Export the actual Playwright screen recording with Vietnamese burnt-in subtitles.
Requires .tools/media-env with imageio-ffmpeg; no audio is synthesized.
"""
import json
import subprocess
from pathlib import Path
import imageio_ffmpeg

root = Path(__file__).resolve().parents[1]
raw_log = (root / '.tools/protected-record.log').read_text()
raw_path = Path(next(line[6:] for line in raw_log.splitlines() if line.startswith('VIDEO ')))
if not raw_path.is_absolute():
    raw_path = root / raw_path
cues = json.loads((root / '.tools/demo-cues.json').read_text())
# Playwright begins recording at page creation. Trim setup/loading before the first explanation.
trim = max(0, cues[0]['start'] - 0.25)
duration = cues[-1]['end'] - trim + 0.3
out = root / 'videos/challenge-4'
out.mkdir(parents=True, exist_ok=True)

def timestamp(seconds):
    ms = max(0, round(seconds * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    sec, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{sec:02},{ms:03}'

srt = '\n\n'.join(f"{i+1}\n{timestamp(c['start']-trim)} --> {timestamp(c['end']-trim)}\n{c['text']}" for i,c in enumerate(cues)) + '\n'
(out / '23127171_challenge4_vi.srt').write_text(srt)
chapters = [{'startSeconds': round(c['start']-trim, 3), 'endSeconds': round(c['end']-trim, 3), 'caption': c['text']} for c in cues]
(out / 'chapters.json').write_text(json.dumps(chapters, ensure_ascii=False, indent=2))
ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
def ass_time(seconds):
    cs = max(0, round(seconds * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    sec, cs = divmod(cs, 100)
    return f'{h}:{m:02}:{sec:02}.{cs:02}'

ass = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,DejaVu Sans,32,&H00FFFFFF,&H000000FF,&H00202020,&H80000000,0,0,0,0,100,100,0,0,1,1,0,2,60,60,26,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
for c in cues:
    caption = c['text'].replace('\n', r'\N')
    ass += f"Dialogue: 0,{ass_time(c['start']-trim)},{ass_time(c['end']-trim)},Default,,0,0,0,,{caption}\n"
(out / '23127171_challenge4_vi.ass').write_text(ass)
subtitle_path = str(out / '23127171_challenge4_vi.ass')
filters = (
    'fps=25,drawbox=x=0:y=ih-124:w=iw:h=124:color=0x112c35@0.96:t=fill,'
    f"ass=filename='{subtitle_path}'"
)

cmd = [ffmpeg, '-y', '-ss', str(trim), '-i', str(raw_path), '-t', str(duration), '-vf', filters,
       '-an', '-c:v', 'libx264', '-crf', '24', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
       '-metadata', 'title=23127171 - Challenge 4: DEX mo rong',
       str(out / '23127171_challenge4_demo.mp4')]
subprocess.run(cmd, check=True, cwd=root)
print('Exported', out / '23127171_challenge4_demo.mp4')
