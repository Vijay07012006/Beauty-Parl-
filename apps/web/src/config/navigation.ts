export const NAVIGATION_ITEMS = {
  super_admin: [
    { section: 'Enterprise Control', items: [
      { label: 'Dashboard', href: '/admin/dashboard' },
      { label: 'Observability', href: '/admin/observability' },
      { label: 'Webhooks', href: '/admin/webhooks' },
      { label: 'A/B Testing', href: '/admin/ab-tests' },
      { label: 'Vendor Approvals', href: '/admin/vendors' },
      { label: 'Audit Logs', href: '/admin/audit-logs' },
      { label: 'Active Sessions', href: '/admin/active-sessions' },
      { label: 'Audit Dashboard', href: '/admin/audit-dashboard' },
    ]},
    { section: 'Store Operations', items: [
      { label: 'Orders', href: '/admin/orders' },
      { label: 'Products', href: '/admin/products' },
      { label: 'Bulk CSV Manager', href: '/admin/products/bulk' },
      { label: 'Users List', href: '/admin/users' },
      { label: 'User Management', href: '/admin/user-management' },
      { label: 'Roles Matrix', href: '/admin/roles' },
      { label: 'Analytics', href: '/admin/analytics' },
      { label: 'Live View', href: '/admin/live' },
    ]}
  ],
  admin: [
    { section: 'Store Management', items: [
      { label: 'Dashboard', href: '/admin/dashboard' },
      { label: 'Orders', href: '/admin/orders' },
      { label: 'Products', href: '/admin/products' },
      { label: 'Bulk CSV Manager', href: '/admin/products/bulk' },
      { label: 'Inventory Alerts', href: '/admin/inventory' },
      { label: 'Coupons', href: '/admin/coupons' },
      { label: 'Flash Sales', href: '/admin/flash-sale' },
      { label: 'Reviews', href: '/admin/reviews' },
      { label: 'UGC Moderation', href: '/admin/ugc' },
      { label: 'Support Tickets', href: '/admin/tickets' },
      { label: 'Live Shopping', href: '/admin/live-shopping' },
      { label: 'Analytics', href: '/admin/analytics' },
      { label: 'Live View', href: '/admin/live' },
      { label: 'Settings', href: '/admin/settings' },
    ]}
  ],
  vendor: [
    { section: 'Vendor Portal', items: [
      { label: 'Merchant Console', href: '/vendor/dashboard' },
      { label: 'Register Partner', href: '/vendor/register' },
      { label: 'Wholesale Panel', href: '/wholesale/dashboard' },
      { label: 'Bulk Replenish', href: '/wholesale/order' },
    ]}
  ],
  user: [
    { section: 'AI & Social Hub', items: [
      { label: 'Virtual Try-On (AR)', href: '/try-on/ar' },
      { label: 'Skin DNA Dashboard', href: '/my-skin/dna' },
      { label: 'Visual Search', href: '/search/visual' },
      { label: 'Community Forums', href: '/community' },
      { label: 'Creator Uploads', href: '/creator/looks' },
      { label: 'Co-Shopping', href: '/live/room/new' },
    ]},
    { section: 'Shopping & Account', items: [
      { label: 'Products', href: '/products' },
      { label: 'Cart', href: '/cart' },
      { label: 'Wishlist', href: '/wishlist' },
      { label: 'Orders', href: '/orders' },
      { label: 'Profile', href: '/profile' },
      { label: 'Referrals', href: '/referral' },
      { label: 'Loyalty', href: '/loyalty' },
      { label: 'Support Chat', href: '/support/chat' },
    ]}
  ]
};
