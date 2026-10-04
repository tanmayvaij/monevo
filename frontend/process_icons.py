import os
from PIL import Image

src_path = "/home/tanmayvaij/.gemini/antigravity-ide/brain/fa6aca22-701e-471f-8a7e-fae48b82b9b2/monevo_logo_1791109230583.png"
out_dir = "/home/tanmayvaij/Projects/monevo/frontend/public"

def process_icon():
    with Image.open(src_path) as img:
        # Convert to RGB just in case
        img = img.convert("RGB")
        
        # Save 192x192
        img_192 = img.resize((192, 192), Image.Resampling.LANCZOS)
        img_192.save(os.path.join(out_dir, "icon-192x192.png"))
        
        # Save 512x512
        img_512 = img.resize((512, 512), Image.Resampling.LANCZOS)
        img_512.save(os.path.join(out_dir, "icon-512x512.png"))
        
        print("Icons generated successfully!")

if __name__ == "__main__":
    process_icon()
