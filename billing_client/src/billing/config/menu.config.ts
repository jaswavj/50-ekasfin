import { routerPathNames } from '../../routes/routerPathNames';

export interface MenuItemConfig {
  id: string;
  name: string;
  url?: string;
  icon: string;
  moduleId?: number;
  submenus?: MenuItemConfig[];
}

/** Main menus: is_group=1. Sub menus use these ids with group_id = parent. */
export const MENU_MODULE = {
  loanApplication: 1,
  loanTracker: 2,
  borrowerReport: 3,
  loanReport: 4,
  paymentHistory: 5,
  savings: 8,
  accounts: 6,
  admin: 7,
} as const;

export const MENU_SUB = {
  bankMaster: 61,
  expense: 62,
  cashDeposit: 63,
  bankTransfer: 64,
  cashBook: 65,
  bankBook: 66,
  ledger: 67,
  dayEnd: 68,
  createUser: 142,
  userPermission: 143,
  companyDetails: 147,
} as const;

/** Create User and User Permission — only user id 1. */
export const ROOT_USER_ID = 1;
export const ROOT_ONLY_MODULES = new Set<number>([
  MENU_SUB.createUser,
  MENU_SUB.userPermission,
]);

const leafIds = (item: MenuItemConfig): number[] => {
  if (item.submenus && item.submenus.length > 0) {
    return item.submenus.flatMap(leafIds);
  }
  return item.moduleId != null ? [item.moduleId] : [];
};

/** Parent-only grants (old users) unlock every child of that group. */
export const expandModuleIds = (moduleIds: number[] | undefined): Set<number> => {
  const allowed = new Set((moduleIds || []).map(Number));
  if ([1, 2, 3, 4, 5].some((id) => allowed.has(id))) {
    allowed.add(MENU_MODULE.savings);
  }
  for (const group of billingMenuConfig) {
    const children = leafIds(group);
    if (children.length === 0) continue;
    const hasChild = children.some((id) => allowed.has(id));
    if (group.moduleId != null && allowed.has(group.moduleId) && !hasChild) {
      children.forEach((id) => allowed.add(id));
    }
    if (hasChild && group.moduleId != null) {
      allowed.add(group.moduleId);
    }
  }
  return allowed;
};

export const filterMenuByModules = (items: MenuItemConfig[], moduleIds: number[], userId = 0): MenuItemConfig[] => {
  const allowed = expandModuleIds(moduleIds);
  if (Number(userId) !== ROOT_USER_ID) {
    ROOT_ONLY_MODULES.forEach((id) => allowed.delete(id));
  }
  const filter = (list: MenuItemConfig[]): MenuItemConfig[] =>
    list
      .map((item) => {
        if (item.submenus && item.submenus.length > 0) {
          const submenus = filter(item.submenus);
          if (submenus.length === 0) return null;
          return { ...item, submenus };
        }
        if (item.moduleId == null || allowed.has(item.moduleId)) return item;
        return null;
      })
      .filter((item): item is MenuItemConfig => item != null);
  return filter(items);
};

export const hasModuleAccess = (moduleIds: number[] | undefined, moduleId: number): boolean =>
  expandModuleIds(moduleIds).has(moduleId);

const firstAllowedPath = (moduleIds: number[] | undefined): string => {
  const allowed = expandModuleIds(moduleIds);
  const walk = (list: MenuItemConfig[]): string | null => {
    for (const item of list) {
      if (item.submenus && item.submenus.length > 0) {
        const nested = walk(item.submenus);
        if (nested) return nested;
      } else if (item.url && (item.moduleId == null || allowed.has(item.moduleId))) {
        return item.url;
      }
    }
    return null;
  };
  return walk(billingMenuConfig) || routerPathNames.home;
};

/** After login: first Admin screen the user is allowed to open. */
export const defaultAppPath = (moduleIds: number[] | undefined): string => firstAllowedPath(moduleIds);

const pathMatches = (pathname: string, url?: string) =>
  !!url && (pathname === url || pathname.startsWith(`${url}/`));

export const moduleIdForPath = (pathname: string): number | null => {
  if (pathname.includes('/app/users/change-password') || pathname.includes('/app/home')) return null;
  let bestUrl = '';
  let bestId: number | null = null;
  const walk = (list: MenuItemConfig[]) => {
    for (const item of list) {
      const url = item.url || '';
      if (pathMatches(pathname, url) && url.length >= bestUrl.length) {
        bestUrl = url;
        bestId = item.moduleId ?? null;
      }
      if (item.submenus) walk(item.submenus);
    }
  };
  walk(billingMenuConfig);
  return bestId;
};

export const billingMenuConfig: MenuItemConfig[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    icon: 'fas fa-chart-line',
    url: routerPathNames.home,
  },
  {
    id: 'loan-application',
    name: 'New Loan Application',
    icon: 'fas fa-file-signature',
    moduleId: MENU_MODULE.loanApplication,
    url: routerPathNames.loans.newApplication,
  },
  {
    id: 'loan-tracker',
    name: 'Collection Sheet',
    icon: 'fas fa-calendar-check',
    moduleId: MENU_MODULE.loanTracker,
    url: routerPathNames.loans.tracker,
  },
  {
    id: 'borrower-report',
    name: 'Member profile view',
    icon: 'fas fa-id-card',
    moduleId: MENU_MODULE.borrowerReport,
    url: routerPathNames.loans.borrowerReport,
  },
  {
    id: 'loan-date-report',
    name: 'Loan Report',
    icon: 'fas fa-chart-bar',
    moduleId: MENU_MODULE.loanReport,
    url: routerPathNames.loans.dateReport,
  },
  {
    id: 'payment-history',
    name: 'Payment History',
    icon: 'fas fa-receipt',
    moduleId: MENU_MODULE.paymentHistory,
    url: routerPathNames.loans.paymentHistory,
  },
  {
    id: 'customer-savings',
    name: 'Savings',
    icon: 'fas fa-piggy-bank',
    moduleId: MENU_MODULE.savings,
    url: routerPathNames.loans.savings,
  },
  {
    id: 'accounts',
    name: 'Accounts',
    icon: 'fas fa-university',
    moduleId: MENU_MODULE.accounts,
    submenus: [
      { id: 'acc-banks', name: 'Bank Master', url: routerPathNames.accounts.banks, icon: 'fas fa-landmark', moduleId: MENU_SUB.bankMaster },
      { id: 'acc-expense', name: 'Expense Entry', url: routerPathNames.accounts.expense, icon: 'fas fa-money-bill-wave', moduleId: MENU_SUB.expense },
      { id: 'acc-deposit', name: 'Cash Deposit', url: routerPathNames.accounts.cashDeposit, icon: 'fas fa-piggy-bank', moduleId: MENU_SUB.cashDeposit },
      { id: 'acc-transfer', name: 'Bank Transfer', url: routerPathNames.accounts.transfer, icon: 'fas fa-exchange-alt', moduleId: MENU_SUB.bankTransfer },
      { id: 'acc-cash-book', name: 'Cash Book', url: routerPathNames.accounts.cashBook, icon: 'fas fa-book', moduleId: MENU_SUB.cashBook },
      { id: 'acc-bank-book', name: 'Bank Book', url: routerPathNames.accounts.bankBook, icon: 'fas fa-book-open', moduleId: MENU_SUB.bankBook },
      { id: 'acc-ledger', name: 'Ledger', url: routerPathNames.accounts.ledger, icon: 'fas fa-balance-scale', moduleId: MENU_SUB.ledger },
      { id: 'acc-day-end', name: 'Day End', url: routerPathNames.accounts.dayEnd, icon: 'fas fa-lock', moduleId: MENU_SUB.dayEnd },
    ],
  },
  {
    id: 'admin',
    name: 'Admin',
    icon: 'fas fa-user-shield',
    moduleId: MENU_MODULE.admin,
    submenus: [
      { id: 'create-user', name: 'Create User', url: routerPathNames.users.create, icon: 'fas fa-user-plus', moduleId: MENU_SUB.createUser },
      { id: 'permission', name: 'User Permission', url: routerPathNames.users.permission, icon: 'fas fa-key', moduleId: MENU_SUB.userPermission },
      { id: 'company-details', name: 'Company Details', url: routerPathNames.admin.companyDetails, icon: 'fas fa-building', moduleId: MENU_SUB.companyDetails },
    ],
  },
];
