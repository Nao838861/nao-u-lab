import subprocess


def run(*args):
    subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True
    )


params = "-c:v libx264 -crf 14 -preset fast -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart -fps_mode passthrough".split()
filter = (
    "scale=iw*2:ih*2:flags=neighbor+accurate_rnd:out_color_matrix=bt709,format=yuv420p"
)
run("-i", "b25.avi", "-vf", filter, *params, "B25.mp4")
run(
    "-i",
    "ref.avi",
    "-i",
    "b25.avi",
    "-filter_complex",
    "[0:v][1:v]hstack=inputs=2," + filter + "[lr]",
    "-map",
    "[lr]",
    "-map",
    "1:a",
    *params,
    "MMC5-MMC3.mp4",
)
