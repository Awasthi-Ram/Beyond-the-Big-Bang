import pymupdf
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageOps
import os

def trim_white(im):
    bg = Image.new(im.mode, im.size, (255, 255, 255))
    diff = ImageChops.difference(im, bg)
    bbox = diff.getbbox()
    if bbox:
        return im.crop(bbox)
    return im

# 1. Extract back cover from the PDF
pdf_path = "Beyond_the_Big_Bang_by_Ram_Awasthi.pdf"
doc = pymupdf.open(pdf_path)

# Render at 300 DPI (zoom = 300 / 72 = 4.166)
matrix = pymupdf.Matrix(4.1666, 4.1666)

print("Rendering back cover...")
page_back = doc[-1]
pix_back = page_back.get_pixmap(matrix=matrix)
pix_back.save("temp_back.png")

# 2. Open images with Pillow
print("Loading original front cover image to avoid white borders...")
img_front = Image.open("front_cover.png").convert("RGB")
img_back = Image.open("temp_back.png").convert("RGB")

# Trim any white margins from the rendered back cover
img_back = trim_white(img_back)

# 3. Target dimensions (12.556" x 9.250" at 300 DPI)
TARGET_WIDTH = 3767
TARGET_HEIGHT = 2775

# Width of each cover with bleed is roughly 1838
COVER_WIDTH = 1838
SPINE_WIDTH = TARGET_WIDTH - (COVER_WIDTH * 2) # 91 pixels

# Resize images to fit the cover areas, cropping slightly if necessary (equivalent to object-fit: cover)
img_front = ImageOps.fit(img_front, (COVER_WIDTH, TARGET_HEIGHT), Image.Resampling.LANCZOS)
img_back = ImageOps.fit(img_back, (COVER_WIDTH, TARGET_HEIGHT), Image.Resampling.LANCZOS)

# 4. Create the full wrap canvas
wrap = Image.new("RGB", (TARGET_WIDTH, TARGET_HEIGHT), color=(5, 10, 21)) # Dark blue-black for spine

# 5. Paste the covers
# Back cover goes on the left
wrap.paste(img_back, (0, 0))
# Front cover goes on the right
wrap.paste(img_front, (COVER_WIDTH + SPINE_WIDTH, 0))

# 6. Add Spine Text
draw = ImageDraw.Draw(wrap)
title = "Beyond the Big Bang"
author = "Ram Awasthi"

try:
    # Try to use a standard Windows font
    font_large = ImageFont.truetype("arialbd.ttf", 45)
    font_small = ImageFont.truetype("arial.ttf", 35)
except:
    font_large = ImageFont.load_default()
    font_small = ImageFont.load_default()

# Create a separate image for the spine text so we can rotate it
spine_text_img = Image.new("RGBA", (TARGET_HEIGHT, SPINE_WIDTH), (0, 0, 0, 0))
spine_draw = ImageDraw.Draw(spine_text_img)

# Draw Title
spine_draw.text((300, (SPINE_WIDTH/2)), title, font=font_large, fill=(232, 213, 163), anchor="lm")
# Draw Author
spine_draw.text((TARGET_HEIGHT - 300, (SPINE_WIDTH/2)), author, font=font_small, fill=(255, 255, 255), anchor="rm")

# Rotate the spine text 270 degrees (so it reads top to bottom on the spine)
spine_text_img = spine_text_img.rotate(270, expand=True)

# Paste the spine text onto the wrap in the center
wrap.paste(spine_text_img, (COVER_WIDTH, 0), spine_text_img)

# 7. Save the final JPEG and PDF
print("Saving final cover images...")
wrap.save("Beyond_the_Big_Bang_Full_Cover.jpg", "JPEG", quality=100)
wrap.save("Beyond_the_Big_Bang_Full_Cover.pdf", "PDF", resolution=300.0)

# Cleanup
if os.path.exists("temp_back.png"):
    os.remove("temp_back.png")
doc.close()

print("Done!")
