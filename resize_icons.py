import sys
from PIL import Image

src_path = "/home/tanmayvaij/Projects/monevo/design/src/assets/monevo-app-icon.png"
dst_512 = "/home/tanmayvaij/Projects/monevo/frontend/public/icon-512x512.png"
dst_192 = "/home/tanmayvaij/Projects/monevo/frontend/public/icon-192x192.png"

try:
    with Image.open(src_path) as img:
        img_512 = img.resize((512, 512), Image.Resampling.LANCZOS)
        img_512.save(dst_512, format="PNG")
        
        img_192 = img.resize((192, 192), Image.Resampling.LANCZOS)
        img_192.save(dst_192, format="PNG")
    print("Successfully resized and copied official icons.")
except Exception as e:
    print(f"Error: {e}")
