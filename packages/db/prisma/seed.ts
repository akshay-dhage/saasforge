// Seeds the `Template` table with ready-to-use business templates.
// Run with: npx tsx prisma/seed.ts   (from packages/db)
// or wire into package.json: "prisma": { "seed": "tsx prisma/seed.ts" }, then `npx prisma db seed`

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const templates = [
  {
    slug: 'marketplace',
    name: 'Marketplace',
    description: 'Two-sided marketplace starter: listings, sellers, and orders.',
    category: 'marketplace',
    iconName: 'Store',
    tablesJson: [
      {
        name: 'listings',
        displayName: 'Listings',
        columns: [
          { name: 'title', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'price_cents', type: 'integer', required: true },
          { name: 'seller_email', type: 'text', required: true },
          { name: 'is_active', type: 'boolean' },
        ],
        seedRows: [
          { title: 'Vintage Leather Jacket', description: 'Genuine leather, size M', price_cents: 8999, seller_email: 'seller@example.com', is_active: true },
          { title: 'Handmade Ceramic Mug', description: 'Stoneware, dishwasher safe', price_cents: 2499, seller_email: 'seller@example.com', is_active: true },
        ],
      },
      {
        name: 'orders',
        displayName: 'Orders',
        columns: [
          { name: 'listing_id', type: 'uuid', required: true },
          { name: 'buyer_email', type: 'text', required: true },
          { name: 'status', type: 'text', required: true },
          { name: 'total_cents', type: 'integer', required: true },
        ],
        seedRows: [],
      },
    ],
  },
  {
    slug: 'crm',
    name: 'CRM',
    description: 'Customer relationship starter: contacts, deals, and activity notes.',
    category: 'crm',
    iconName: 'Users',
    tablesJson: [
      {
        name: 'contacts',
        displayName: 'Contacts',
        columns: [
          { name: 'name', type: 'text', required: true },
          { name: 'email', type: 'text', required: true, unique: true },
          { name: 'company', type: 'text' },
          { name: 'stage', type: 'text' },
        ],
        seedRows: [
          { name: 'Priya Sharma', email: 'priya@acme.com', company: 'Acme Co', stage: 'lead' },
          { name: 'James Lee', email: 'james@globex.com', company: 'Globex', stage: 'customer' },
        ],
      },
      {
        name: 'deals',
        displayName: 'Deals',
        columns: [
          { name: 'contact_id', type: 'uuid', required: true },
          { name: 'value_cents', type: 'integer', required: true },
          { name: 'stage', type: 'text', required: true },
          { name: 'close_date', type: 'timestamp' },
        ],
        seedRows: [],
      },
    ],
  },
  {
    slug: 'booking',
    name: 'Booking & Appointments',
    description: 'Services, providers, and time-slot bookings for appointment-based businesses.',
    category: 'booking',
    iconName: 'Calendar',
    tablesJson: [
      {
        name: 'services',
        displayName: 'Services',
        columns: [
          { name: 'name', type: 'text', required: true },
          { name: 'duration_minutes', type: 'integer', required: true },
          { name: 'price_cents', type: 'integer', required: true },
        ],
        seedRows: [
          { name: 'Haircut', duration_minutes: 30, price_cents: 3500 },
          { name: 'Consultation', duration_minutes: 60, price_cents: 0 },
        ],
      },
      {
        name: 'bookings',
        displayName: 'Bookings',
        columns: [
          { name: 'service_id', type: 'uuid', required: true },
          { name: 'customer_email', type: 'text', required: true },
          { name: 'starts_at', type: 'timestamp', required: true },
          { name: 'status', type: 'text', required: true },
        ],
        seedRows: [],
      },
    ],
  },
  {
    slug: 'social',
    name: 'Social Feed',
    description: 'Posts, likes, and comments for a basic social or community app.',
    category: 'social',
    iconName: 'MessageCircle',
    tablesJson: [
      {
        name: 'posts',
        displayName: 'Posts',
        columns: [
          { name: 'author_email', type: 'text', required: true },
          { name: 'content', type: 'text', required: true },
          { name: 'like_count', type: 'integer' },
        ],
        seedRows: [
          { author_email: 'demo@example.com', content: 'Welcome to the community!', like_count: 0 },
        ],
      },
      {
        name: 'comments',
        displayName: 'Comments',
        columns: [
          { name: 'post_id', type: 'uuid', required: true },
          { name: 'author_email', type: 'text', required: true },
          { name: 'content', type: 'text', required: true },
        ],
        seedRows: [],
      },
    ],
  },
  {
    slug: 'saas-starter',
    name: 'SaaS Starter',
    description: 'Bare-bones multi-tenant SaaS: organizations and members, ready for tenant-scoped data.',
    category: 'saas-starter',
    iconName: 'Layers',
    tablesJson: [
      {
        name: 'organizations',
        displayName: 'Organizations',
        columns: [
          { name: 'name', type: 'text', required: true },
          { name: 'plan', type: 'text' },
        ],
        seedRows: [{ name: 'Demo Org', plan: 'free' }],
      },
      {
        name: 'org_members',
        displayName: 'Organization Members',
        columns: [
          { name: 'organization_id', type: 'uuid', required: true },
          { name: 'email', type: 'text', required: true },
          { name: 'role', type: 'text', required: true },
        ],
        seedRows: [],
      },
    ],
  },
];

async function main() {
  for (const t of templates) {
    await prisma.template.upsert({
      where: { slug: t.slug },
      create: {
        slug: t.slug,
        name: t.name,
        description: t.description,
        category: t.category,
        iconName: t.iconName,
        tablesJson: t.tablesJson,
      },
      update: {
        name: t.name,
        description: t.description,
        category: t.category,
        iconName: t.iconName,
        tablesJson: t.tablesJson,
      },
    });
    console.log(`Seeded template: ${t.name}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
