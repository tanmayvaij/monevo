import sys

with open("frontend/src/app/dashboard/accounts/page.tsx", "r") as f:
    content = f.read()

# 1. Import AccountDialog
content = content.replace(
    'import { RepayLoanDialog } from "@/components/RepayLoanDialog";',
    'import { RepayLoanDialog } from "@/components/RepayLoanDialog";\nimport { AccountDialog } from "@/components/AccountDialog";'
)

# 2. Update AddAccountDialog invocation
content = content.replace(
    '<AddAccountDialog onAdd={() => {',
    '<AccountDialog mode="add" onSuccess={() => {'
)

# 3. Update EditAccountDialog invocation
content = content.replace(
    '<EditAccountDialog account={account} onEdit={() => {',
    '<AccountDialog mode="edit" account={account} onSuccess={() => {'
)

# 4. Remove AddAccountDialog and EditAccountDialog
# They start at 'function AddAccountDialog' and go to the end of the file.
start_index = content.find("function AddAccountDialog")
if start_index != -1:
    content = content[:start_index]

with open("frontend/src/app/dashboard/accounts/page.tsx", "w") as f:
    f.write(content)
