import os
from PIL import Image

def create_icon(size, filename):
    img = Image.new('RGB', (size, size), color = (0, 0, 0))
    img.save(filename)

create_icon(192, '/home/tanmayvaij/Projects/monevo/frontend/public/icon-192x192.png')
create_icon(512, '/home/tanmayvaij/Projects/monevo/frontend/public/icon-512x512.png')
