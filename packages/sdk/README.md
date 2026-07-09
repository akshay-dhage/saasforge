# @nexus/sdk

Official JavaScript/TypeScript client for the Nexus BaaS API. Works in Node.js 18+ and in the browser (uses the native `fetch` API — no other dependencies).

## Install

```bash
npm install @nexus/sdk
```

## Quick start

```ts
import { NexusClient } from '@nexus/sdk';

const nexus = new NexusClient({
  apiKey: 'nxk_live_xxxxxxxxxxxx',     // from Dashboard → Settings → API Keys
  projectId: 'your-project-id',
  baseUrl: 'http://localhost:3001/v1', // your Nexus API URL — required if self-hosting
});
```

## SQL tables

```ts
const orders = nexus.table('orders');

await orders.insert({ customer_email: 'a@b.com', total_cents: 4200 });
const rows = await orders.select({ filter: { status: 'paid' }, sort: 'createdAt:desc', limit: 20 });
await orders.update(rowId, { status: 'shipped' });
await orders.delete(rowId);
```

## Multi-tenant tables

If a table was created with "Multi-tenant" turned on, every request needs a tenant ID. Create one client per logged-in end-user of your app:

```ts
const tenantNexus = nexus.forTenant(currentOrg.id);
const rows = await tenantNexus.table('invoices').select(); // only this tenant's rows
```

## NoSQL collections

```ts
const events = nexus.collection('events');

await events.insert({ type: 'signup', userId: '123' });
const recent = await events.find({ filter: { type: 'signup' }, limit: 10 });
```

## SMS

```ts
await nexus.sms.send('+15551234567', 'Your order has shipped!');
const logs = await nexus.sms.logs(20);
```

## Push notifications

Send a push notification to one of your end-users (they must have subscribed via the Nexus push API on your frontend):

```ts
await nexus.push.send(nexusUserId, 'Order shipped', 'Track your package here', '/orders/123');
```

## Cloud functions

```ts
const { result, logs } = await nexus.functions.invoke('calculateShipping', { weight: 2.5 });
```

## Error handling

All errors throw `NexusError` with `.status` and `.body`:

```ts
import { NexusError } from '@nexus/sdk';

try {
  await nexus.table('orders').insert({});
} catch (err) {
  if (err instanceof NexusError) {
    console.error(err.status, err.message, err.body);
  }
}
```
