import os
import subprocess
import sys

print("Building real gameplay promo video...")

OUTPUT_DIR = "/tmp/promo_build"
os.makedirs(OUTPUT_DIR, exist_ok=True)
FINAL_OUTPUT = "public/promo_gameplay_trailer.mp4"

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

# Check required files
required_assets = [
    "public/assets/aistudio/trea_f3a0f37b.jpg",
    "public/assets/aistudio/image_83c54ac3.png",
    "public/assets/aistudio/Recording_2026-12-02_151824_abec487c.mp4",
    "public/assets/aistudio/image_43b19074.png",
    "public/assets/aistudio/image_6481e436.png",
    "public/assets/aistudio/image_4e226742.png",
]

for a in required_assets:
    if not os.path.exists(a):
        print(f"Warning: asset {a} missing!")

# 1. Segment 1: Title & Cinematic Introduction (6s)
# Input: trea_f3a0f37b.jpg
seg1_path = os.path.join(OUTPUT_DIR, "seg1.mp4")
cmd1 = [
    "ffmpeg", "-y", "-loop", "1", "-i", "public/assets/aistudio/trea_f3a0f37b.jpg",
    "-t", "6",
    "-vf", (
        "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
        "zoompan=z='min(zoom+0.0015,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=180:s=1280x720:fps=30,"
        f"drawbox=y=ih-180:color=black@0.65:width=iw:height=180:t=fill,"
        f"drawtext=fontfile='{FONT}':text='TREASURE HUNT: WILD KINGDOMS':fontcolor=0xfde047:fontsize=44:x=(w-text_w)/2:y=h-145:shadowcolor=black:shadowx=3:shadowy=3,"
        f"drawtext=fontfile='{FONT_REG}':text='A 3D OPEN-WORLD EXPEDITION · MULTI-BIOME ADVENTURE':fontcolor=0x67e8f9:fontsize=22:x=(w-text_w)/2:y=h-90:shadowcolor=black:shadowx=2:shadowy=2,"
        f"drawtext=fontfile='{FONT}':text='★ SPECIAL 3D GAMEPLAY TRAILER ★':fontcolor=0xffffff:fontsize=18:x=(w-text_w)/2:y=40:box=1:boxcolor=0x06b6d4@0.6:boxborderw=8,"
        "fade=t=in:st=0:d=0.8,fade=t=out:st=5.2:d=0.8"
    ),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
    seg1_path
]
print("Generating Segment 1...")
subprocess.run(cmd1, check=True)

# 2. Segment 2: Vast Biomes & Ancient Kingdom River Canyon (6s)
# Input: image_83c54ac3.png (1919x972 real gameplay screenshot showing canyon, waterfall, rope, UI)
seg2_path = os.path.join(OUTPUT_DIR, "seg2.mp4")
cmd2 = [
    "ffmpeg", "-y", "-loop", "1", "-i", "public/assets/aistudio/image_83c54ac3.png",
    "-t", "6",
    "-vf", (
        "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,"
        "zoompan=z='min(zoom+0.001,1.12)':x='iw/2-(iw/zoom/2)+sin(in/30)*20':y='ih/2-(ih/zoom/2)':d=180:s=1280x720:fps=30,"
        f"drawbox=y=ih-170:color=black@0.65:width=iw:height=170:t=fill,"
        f"drawtext=fontfile='{FONT}':text='FIVE UNIQUE PROCEDURAL WORLDS':fontcolor=0x38bdf8:fontsize=40:x=(w-text_w)/2:y=h-138:shadowcolor=black:shadowx=3:shadowy=3,"
        f"drawtext=fontfile='{FONT_REG}':text='Jungle · Desert Dunes · Frozen Peaks · Volcanic Caldera · Ancient Citadel':fontcolor=0xffffff:fontsize=22:x=(w-text_w)/2:y=h-88:shadowcolor=black:shadowx=2:shadowy=2,"
        f"drawtext=fontfile='{FONT}':text='FEATURE: DYNAMIC 3D ENVIRONMENTS':fontcolor=0xfef08a:fontsize=17:x=40:y=35:box=1:boxcolor=0x0369a1@0.7:boxborderw=6,"
        "fade=t=in:st=0:d=0.5,fade=t=out:st=5.4:d=0.6"
    ),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
    seg2_path
]
print("Generating Segment 2...")
subprocess.run(cmd2, check=True)

# 3. Segment 3: Real Video Recording of Traversal & Rope Swinging (6s)
# Input: Recording_2026-12-02_151824_abec487c.mp4
# Loop or slow down to fill 6s
seg3_path = os.path.join(OUTPUT_DIR, "seg3.mp4")
cmd3 = [
    "ffmpeg", "-y", "-stream_loop", "2", "-i", "public/assets/aistudio/Recording_2026-12-02_151824_abec487c.mp4",
    "-t", "6",
    "-vf", (
        "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
        f"drawbox=y=ih-170:color=black@0.65:width=iw:height=170:t=fill,"
        f"drawtext=fontfile='{FONT}':text='UNMATCHED FREEDOM OF MOVEMENT':fontcolor=0x22d3ee:fontsize=40:x=(w-text_w)/2:y=h-138:shadowcolor=black:shadowx=3:shadowy=3,"
        f"drawtext=fontfile='{FONT_REG}':text='Canyon Rope Swings · High-Speed Zip-Lines · Cliff Climbing · Deep Dives':fontcolor=0xffffff:fontsize=22:x=(w-text_w)/2:y=h-88:shadowcolor=black:shadowx=2:shadowy=2,"
        f"drawtext=fontfile='{FONT}':text='ACTUAL IN-GAME TRAVERSAL':fontcolor=0xfde047:fontsize=17:x=40:y=35:box=1:boxcolor=0x0f766e@0.7:boxborderw=6,"
        "fade=t=in:st=0:d=0.5,fade=t=out:st=5.4:d=0.6"
    ),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
    seg3_path
]
print("Generating Segment 3...")
subprocess.run(cmd3, check=True)

# 4. Segment 4: Armed AI Rival & Combat (6s)
# Input: image_43b19074.png (Night archery with bow, coins, combat HUD)
seg4_path = os.path.join(OUTPUT_DIR, "seg4.mp4")
cmd4 = [
    "ffmpeg", "-y", "-loop", "1", "-i", "public/assets/aistudio/image_43b19074.png",
    "-t", "6",
    "-vf", (
        "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
        "zoompan=z='min(zoom+0.0012,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=180:s=1280x720:fps=30,"
        f"drawbox=y=ih-170:color=black@0.65:width=iw:height=170:t=fill,"
        f"drawtext=fontfile='{FONT}':text='ARMED AI RIVAL & DEADLY WILDLIFE':fontcolor=0xf87171:fontsize=40:x=(w-text_w)/2:y=h-138:shadowcolor=black:shadowx=3:shadowy=3,"
        f"drawtext=fontfile='{FONT_REG}':text='Opponent Jumps Gaps, Hunts Relics & Fights Back with Swords and Bows':fontcolor=0xffffff:fontsize=22:x=(w-text_w)/2:y=h-88:shadowcolor=black:shadowx=2:shadowy=2,"
        f"drawtext=fontfile='{FONT}':text='COMBAT: MELEE & RANGED ARSENAL':fontcolor=0xffedd5:fontsize=17:x=40:y=35:box=1:boxcolor=0x991b1b@0.7:boxborderw=6,"
        "fade=t=in:st=0:d=0.5,fade=t=out:st=5.4:d=0.6"
    ),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
    seg4_path
]
print("Generating Segment 4...")
subprocess.run(cmd4, check=True)

# 5. Segment 5: Secrets, Puzzles & Guardian Boss (6s)
# Input: image_6481e436.png
seg5_path = os.path.join(OUTPUT_DIR, "seg5.mp4")
cmd5 = [
    "ffmpeg", "-y", "-loop", "1", "-i", "public/assets/aistudio/image_6481e436.png",
    "-t", "6",
    "-vf", (
        "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
        "zoompan=z='min(zoom+0.0012,1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=180:s=1280x720:fps=30,"
        f"drawbox=y=ih-170:color=black@0.65:width=iw:height=170:t=fill,"
        f"drawtext=fontfile='{FONT}':text='GLYPH PUZZLES & GUARDIAN BOSSES':fontcolor=0xc084fc:fontsize=40:x=(w-text_w)/2:y=h-138:shadowcolor=black:shadowx=3:shadowy=3,"
        f"drawtext=fontfile='{FONT_REG}':text='Decipher Ancient Crypts, Unseal Vaults & Defeat Mighty Sentinels':fontcolor=0xffffff:fontsize=22:x=(w-text_w)/2:y=h-88:shadowcolor=black:shadowx=2:shadowy=2,"
        f"drawtext=fontfile='{FONT}':text='SECRETS & VAULTS':fontcolor=0xfae8ff:fontsize=17:x=40:y=35:box=1:boxcolor=0x6b21a8@0.7:boxborderw=6,"
        "fade=t=in:st=0:d=0.5,fade=t=out:st=5.4:d=0.6"
    ),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
    seg5_path
]
print("Generating Segment 5...")
subprocess.run(cmd5, check=True)

# 6. Segment 6: The Winning Goal & Triumphant Victory (6s)
# Input: image_9bdb48fc.png
seg6_path = os.path.join(OUTPUT_DIR, "seg6.mp4")
cmd6 = [
    "ffmpeg", "-y", "-loop", "1", "-i", "public/assets/aistudio/image_9bdb48fc.png",
    "-t", "6",
    "-vf", (
        "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,"
        "zoompan=z='min(zoom+0.0014,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=180:s=1280x720:fps=30,"
        f"drawbox=y=ih-180:color=black@0.75:width=iw:height=180:t=fill,"
        f"drawtext=fontfile='{FONT}':text='THE WINNING GOAL: RACE TO 12-14 PTS':fontcolor=0xfbbf24:fontsize=42:x=(w-text_w)/2:y=h-145:shadowcolor=black:shadowx=3:shadowy=3,"
        f"drawtext=fontfile='{FONT_REG}':text='Outscore Your Rival · Claim Golden Chests · Unlock All 5 Kingdoms!':fontcolor=0x38bdf8:fontsize=22:x=(w-text_w)/2:y=h-92:shadowcolor=black:shadowx=2:shadowy=2,"
        f"drawtext=fontfile='{FONT}':text='PLAY TREASURE HUNT WILD KINGDOMS NOW!':fontcolor=0xffffff:fontsize=20:x=(w-text_w)/2:y=40:box=1:boxcolor=0xd97706@0.75:boxborderw=8,"
        "fade=t=in:st=0:d=0.5,fade=t=out:st=5.2:d=0.8"
    ),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
    seg6_path
]
print("Generating Segment 6...")
subprocess.run(cmd6, check=True)

# 7. Concatenate all segments into continuous video
concat_txt = os.path.join(OUTPUT_DIR, "concat.txt")
with open(concat_txt, "w") as f:
    f.write(f"file '{seg1_path}'\n")
    f.write(f"file '{seg2_path}'\n")
    f.write(f"file '{seg3_path}'\n")
    f.write(f"file '{seg4_path}'\n")
    f.write(f"file '{seg5_path}'\n")
    f.write(f"file '{seg6_path}'\n")

raw_concat_video = os.path.join(OUTPUT_DIR, "video_only.mp4")
subprocess.run([
    "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", concat_txt,
    "-c", "copy", raw_concat_video
], check=True)

# 8. Generate rich atmospheric soundtrack with rhythmic percussion & synth chords
# Total duration = 36 seconds
audio_track = os.path.join(OUTPUT_DIR, "soundtrack.aac")
cmd_audio = [
    "ffmpeg", "-y",
    "-f", "lavfi",
    "-i", (
        # Synth bass + chord progression + rhythm clicks
        "aevalsrc="
        "'0.15*sin(2*PI*110*t) + 0.12*sin(2*PI*164.8*t) + 0.1*sin(2*PI*220*t*if(lt(mod(t,4),2),1,1.25)) "
        "+ 0.08*sin(2*PI*330*t) + 0.06*sin(2*PI*440*t*(1+0.005*sin(2*PI*4*t))) "
        "+ 0.18*sin(2*PI*55*t)*exp(-mod(t,0.5)*15)"
        f"|0.15*sin(2*PI*110*t) + 0.12*sin(2*PI*164.8*t) + 0.1*sin(2*PI*220*t*if(lt(mod(t,4),2),1,1.25)) "
        "+ 0.08*sin(2*PI*330*t) + 0.06*sin(2*PI*440*t*(1+0.005*sin(2*PI*4*t))) "
        "+ 0.18*sin(2*PI*55*t)*exp(-mod(t,0.5)*15)'"
        ":s=48000:d=36"
    ),
    "-c:a", "aac", "-b:a", "192k", audio_track
]
print("Synthesizing audio soundtrack...")
subprocess.run(cmd_audio, check=True)

# 9. Combine video + audio into final MP4
cmd_final = [
    "ffmpeg", "-y",
    "-i", raw_concat_video,
    "-i", audio_track,
    "-c:v", "copy",
    "-c:a", "aac",
    "-b:a", "192k",
    "-shortest",
    "-movflags", "+faststart",
    FINAL_OUTPUT
]
print("Exporting final trailer to", FINAL_OUTPUT)
subprocess.run(cmd_final, check=True)

print("SUCCESS! Video created at", FINAL_OUTPUT, f"Size: {os.path.getsize(FINAL_OUTPUT)} bytes")
