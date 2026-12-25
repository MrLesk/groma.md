---
type: C4 Component
title: Orders
status: stable
groma:
  id: orders
  parent: api
  draft: product-reviews
  code:
    - scanner: typescript
      file: src/orders.ts
---

Owns the order lifecycle.

## Draft relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/orders.ts](../../../../../../src/orders.ts) | [src/stock.ts](../../../../../../src/stock.ts) | Asks for a review | Function call |
