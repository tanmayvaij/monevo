import sys
import re

app_ts_path = "/home/tanmayvaij/Projects/monevo/design/src/App.tsx"
css_path = "/home/tanmayvaij/Projects/monevo/design/src/index.css"
output_path = "/home/tanmayvaij/Projects/monevo/frontend/src/app/page.tsx"

with open(app_ts_path, "r", encoding="utf-8") as f:
    app_tsx = f.read()

with open(css_path, "r", encoding="utf-8") as f:
    css_content = f.read()

# Scope the CSS
css_content = css_content.replace('html {', 'html:has(.app-shell) {')
css_content = css_content.replace('body {', 'body:has(.app-shell) {')
# Remove imports in CSS
css_content = re.sub(r'@import url.*?;', '', css_content)
css_content = re.sub(r'@import "tailwindcss";', '', css_content)

# Fix image import in React
app_tsx = app_tsx.replace('import monevoIcon from "./assets/monevo-app-icon.png";', '')
app_tsx = app_tsx.replace('{monevoIcon}', '"/icon-512x512.png"')

# Inject CSS into the render
# Find the return (
#     <main className="app-shell">
# And inject <style dangerouslySetInnerHTML={{ __html: `...` }} />

style_tag = f"<style dangerouslySetInnerHTML={{{{ __html: `{css_content}` }}}} />"
app_tsx = app_tsx.replace(
    '<main className="app-shell">', 
    f'<main className="app-shell">\n      {style_tag}'
)

# Prepend "use client" and Next.js Link if needed
final_code = '"use client";\n' + app_tsx

with open(output_path, "w", encoding="utf-8") as f:
    f.write(final_code)

print("Successfully injected design App.tsx into Next.js page.tsx.")
