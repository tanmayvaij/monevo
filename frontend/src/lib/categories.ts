export interface CategoryOption {
  value: string;
  label: string;
  iconSrc: string;
  badgeBg: string;
}

export const EXPENSE_CATEGORIES = [
  "Food",
  "Groceries",
  "Transport",
  "Shopping",
  "Entertainment",
  "Grooming",
  "Bills & Utilities",
  "Repairs",
  "Health",
  "Education",
  "Bank",
  "Work",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Salary",
  "Bank",
  "Family",
  "Cashback & Rewards",
  "Freelance",
  "Income",
  "Other",
] as const;

export const INVESTMENT_CATEGORIES = [
  "Investment",
  "Fixed Deposit",
  "Historical SIP",
] as const;

export const SPLIT_CATEGORIES = [
  "Split Shared",
  "Split Clear",
  "Past Udhari",
] as const;

export const TRANSFER_CATEGORIES = [
  "Internal Transfer",
  "Credit Card Bill",
  "Fixed Deposit",
] as const;

export function getCategoryVisuals3D(category?: string, type?: string): { iconSrc: string; bg: string } {
  const cat = (category || "").toLowerCase();

  if (cat.includes("food") || cat.includes("dining") || cat.includes("restaurant")) {
    return { iconSrc: "/icons_3d/food.png", bg: "bg-[#fff4ed] border-[#fed7aa]" };
  }
  if (cat.includes("grocer")) {
    return { iconSrc: "/icons_3d/groceries.png", bg: "bg-[#edf4fe] border-[#cfe0fb]" };
  }
  if (cat.includes("transport") || cat.includes("fuel") || cat.includes("travel")) {
    return { iconSrc: "/icons_3d/transport.svg", bg: "bg-[#fef9e7] border-[#fde68a]" };
  }
  if (cat.includes("shopping") || cat.includes("groom")) {
    return { iconSrc: "/icons_3d/shopping.svg", bg: "bg-[#fdf2f8] border-[#fbcfe8]" };
  }
  if (cat.includes("entertain") || cat.includes("educat") || cat.includes("movie")) {
    return { iconSrc: "/icons_3d/entertainment.svg", bg: "bg-[#f3edfe] border-[#ddd0fb]" };
  }
  if (cat.includes("repair") || cat.includes("health") || cat.includes("utilit")) {
    return { iconSrc: "/icons_3d/repairs.svg", bg: "bg-[#ecfeff] border-[#a5f3fc]" };
  }
  if (cat.includes("credit card") || cat === "bill" || cat.includes("bills")) {
    return { iconSrc: "/icons_3d/debt.png", bg: "bg-[#fdeeee] border-[#f6c5c5]" };
  }
  if (cat.includes("split") || cat.includes("family") || cat.includes("udhari") || type === "loan_given" || type === "loan_repaid") {
    return { iconSrc: "/icons_3d/friends.png", bg: "bg-[#fdeeee] border-[#f6c5c5]" };
  }
  if (cat.includes("work") || cat.includes("reimburs") || type === "reimbursable_expense" || type === "reimbursement_received") {
    return { iconSrc: "/icons_3d/company.png", bg: "bg-[#f3edfe] border-[#ddd0fb]" };
  }
  if (cat.includes("invest") || cat.includes("sip") || cat.includes("fixed deposit") || type === "investment" || type === "initial_investment") {
    return { iconSrc: "/icons_3d/invested.png", bg: "bg-[#f3edfe] border-[#ddd0fb]" };
  }
  if (cat.includes("bank") || cat.includes("transfer") || cat.includes("opening") || cat.includes("initial balance")) {
    return { iconSrc: "/icons_3d/liquid.png", bg: "bg-[#edf4fe] border-[#cfe0fb]" };
  }
  if (cat.includes("salary") || cat.includes("income") || cat.includes("cashback") || cat.includes("freelance") || type === "income") {
    return { iconSrc: "/icons_3d/owed.png", bg: "bg-[#fef5e7] border-[#faddb5]" };
  }

  return { iconSrc: "/icons_3d/owed.png", bg: "bg-[#f6f9f7] border-[#e4ebe7]" };
}

export function getCategoriesForType(type: string, currentCategory?: string): string[] {
  let list: readonly string[] = EXPENSE_CATEGORIES;

  if (type === "income") {
    list = INCOME_CATEGORIES;
  } else if (type === "investment" || type === "initial_investment") {
    list = INVESTMENT_CATEGORIES;
  } else if (type === "loan_given" || type === "loan_repaid" || type === "initial_loan_given") {
    list = SPLIT_CATEGORIES;
  } else if (type === "transfer") {
    list = TRANSFER_CATEGORIES;
  } else if (type === "reimbursable_expense" || type === "reimbursement_received") {
    list = ["Work", "Transport", "Food", "Other"];
  }

  const result = [...list];
  if (currentCategory && !result.includes(currentCategory)) {
    result.unshift(currentCategory);
  }
  return result;
}
